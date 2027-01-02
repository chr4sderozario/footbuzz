/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 * Persistent Server-Side Slug <-> Internal Entity ID Registry
 *
 * Maintains collision-free, permanent mappings between public FootBuzz slugs
 * (/matches/{slug}, /teams/{slug}, /players/{slug}, /competitions/{slug}, /news/{slug})
 * and internal provider identifiers (e.g. ESPN numeric event/team/league IDs).
 *
 * Persists safely to disk on writable Node runtimes with graceful in-memory fallback
 * on read-only serverless deployments.
 */

import fs from 'fs';
import path from 'path';
import type { Match, FootballNewsItem } from '../types/football.js';
import { TEAMS_DATA } from '../data/teams.js';
import { PLAYERS_DATA } from '../data/players.js';
import { COMPETITIONS_DATA } from '../data/competitions.js';
import { HISTORICAL_VERIFIED_MATCHES } from '../data/historicalMatches.js';
import { WOMENS_TOP_TEAMS, WOMENS_LEAGUES } from '../data/womensFootball.js';
import { OFFICIAL_PROVIDER_COMPETITIONS } from '../services/espnCompetitionService.js';
import {
  buildMatchSlugFromMatch,
  buildTeamSlug,
  buildPlayerSlug,
  buildCompetitionSlug,
  buildNewsSlug,
  CANONICAL_COMPETITION_SLUGS,
  createFootBuzzShortId,
  resolveCompetitionRecordBySlugOrId,
  type PublicEntityType,
} from '../utils/urlArchitecture.js';

export interface RegistryEntry {
  type: PublicEntityType;
  slug: string;
  internalId: string;
  providerId?: string;
  title?: string;
  date?: string;
  isHistorical?: boolean;
  meta?: {
    homeTeam?: string;
    awayTeam?: string;
    competition?: string;
    crestHome?: string;
    crestAway?: string;
    scoreHome?: number | null;
    scoreAway?: number | null;
    status?: string;
    externalUrl?: string;
    description?: string;
    imageUrl?: string;
    published?: string;
  };
  updatedAt: string;
}

interface PersistedRegistryShape {
  version: number;
  entries: RegistryEntry[];
}

const REGISTRY_FILE = path.resolve(process.cwd(), '.aistudio', 'url_slug_registry.json');

class SlugRegistry {
  private byKey = new Map<string, RegistryEntry>(); // `${type}:${slug}` -> entry
  private byInternalId = new Map<string, RegistryEntry>(); // `${type}:${internalId}` -> entry
  private initialized = false;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private canPersist = true;

  private init() {
    if (this.initialized) return;
    this.initialized = true;
    this.loadFromDisk();
    this.seedStaticCatalog();
  }

  private entryKey(type: PublicEntityType, slug: string): string {
    return `${type}:${slug.toLowerCase().trim()}`;
  }

  private idKey(type: PublicEntityType, internalId: string): string {
    return `${type}:${internalId.toLowerCase().trim()}`;
  }

  private loadFromDisk() {
    try {
      if (fs.existsSync(REGISTRY_FILE)) {
        const raw = fs.readFileSync(REGISTRY_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as PersistedRegistryShape;
        if (parsed && Array.isArray(parsed.entries)) {
          for (const e of parsed.entries) {
            if (e && e.type && e.slug && e.internalId) {
              this.byKey.set(this.entryKey(e.type, e.slug), e);
              this.byInternalId.set(this.idKey(e.type, e.internalId), e);
              if (e.providerId) {
                this.byInternalId.set(this.idKey(e.type, e.providerId), e);
              }
            }
          }
        }
      }
    } catch {
      this.canPersist = false;
    }
  }

  private schedulePersist() {
    if (!this.canPersist) return;
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.flushToDisk();
    }, 800);
    if (typeof this.saveTimer.unref === 'function') {
      this.saveTimer.unref();
    }
  }

  public flushToDisk() {
    if (!this.canPersist) return;
    try {
      const dir = path.dirname(REGISTRY_FILE);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const uniqueEntries = Array.from(this.byKey.values());
      const payload: PersistedRegistryShape = {
        version: 1,
        entries: uniqueEntries.slice(-10000),
      };
      const tmp = `${REGISTRY_FILE}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(payload, null, 2), 'utf-8');
      fs.renameSync(tmp, REGISTRY_FILE);
    } catch {
      this.canPersist = false;
    }
  }

  private registerInternal(
    type: PublicEntityType,
    preferredSlug: string,
    internalId: string,
    providerId?: string,
    extra: Partial<RegistryEntry> = {}
  ): RegistryEntry {
    this.init();
    const normInternal = String(internalId).trim();
    const normProvider = providerId ? String(providerId).trim() : undefined;

    // Preserve permanent slug if this exact entity was already registered
    const existingById =
      this.byInternalId.get(this.idKey(type, normInternal)) ||
      (normProvider ? this.byInternalId.get(this.idKey(type, normProvider)) : undefined);
    if (existingById) {
      if (extra.meta) {
        existingById.meta = { ...existingById.meta, ...extra.meta };
        existingById.updatedAt = new Date().toISOString();
        this.schedulePersist();
      }
      return existingById;
    }

    let slug = preferredSlug.toLowerCase().trim();
    const existingAtSlug = this.byKey.get(this.entryKey(type, slug));
    if (existingAtSlug && existingAtSlug.internalId.toLowerCase() !== normInternal.toLowerCase()) {
      // Collision detected: append stable FootBuzz-specific short identifier
      slug = `${slug}-${createFootBuzzShortId(normInternal)}`;
      if (this.byKey.has(this.entryKey(type, slug))) {
        slug = `${slug}-2`;
      }
    }

    const entry: RegistryEntry = {
      type,
      slug,
      internalId: normInternal,
      providerId: normProvider,
      title: extra.title,
      date: extra.date,
      isHistorical: extra.isHistorical,
      meta: extra.meta,
      updatedAt: new Date().toISOString(),
    };

    this.byKey.set(this.entryKey(type, slug), entry);
    this.byInternalId.set(this.idKey(type, normInternal), entry);
    if (normProvider) {
      this.byInternalId.set(this.idKey(type, normProvider), entry);
    }
    this.schedulePersist();
    return entry;
  }

  private seedStaticCatalog() {
    for (const c of CANONICAL_COMPETITION_SLUGS) {
      const id = c.internalIds[0] || c.slug;
      this.registerSeed('competition', c.slug, id, c.providerSlugs[0], { title: c.name });
      this.registerSeed('standings', c.slug, id, c.providerSlugs[0], { title: `${c.name} Standings` });
    }
    for (const c of COMPETITIONS_DATA) {
      const slug = buildCompetitionSlug(c.name, c.id);
      this.registerSeed('competition', slug, c.id, undefined, { title: c.name });
    }
    for (const c of OFFICIAL_PROVIDER_COMPETITIONS) {
      const slug = buildCompetitionSlug(c.name, c.slug);
      this.registerSeed('competition', slug, c.id, c.slug, { title: c.name });
      this.registerSeed('standings', slug, c.id, c.slug, { title: `${c.name} Standings` });
    }
    for (const wl of WOMENS_LEAGUES) {
      const slug = buildCompetitionSlug(wl.name, wl.id);
      this.registerSeed('competition', slug, wl.id, undefined, { title: wl.name });
    }
    for (const t of TEAMS_DATA) {
      this.registerSeed('team', buildTeamSlug(t.shortName || t.name, t.id), t.id, undefined, { title: t.shortName || t.name });
    }
    for (const wt of WOMENS_TOP_TEAMS) {
      const wtShort = (wt as { shortName?: string }).shortName;
      this.registerSeed('team', buildTeamSlug(wtShort || wt.name, wt.id), wt.id, undefined, { title: wtShort || wt.name });
    }
    for (const p of PLAYERS_DATA) {
      this.registerSeed('player', buildPlayerSlug(p.name, p.id), p.id, undefined, { title: p.name });
    }
    for (const hm of HISTORICAL_VERIFIED_MATCHES) {
      this.registerSeed('match', buildMatchSlugFromMatch(hm), hm.id, hm.providerMatchId, {
        title: `${hm.homeTeam.name} vs ${hm.awayTeam.name}`,
        date: hm.date,
        isHistorical: true,
        meta: {
          homeTeam: hm.homeTeam.name,
          awayTeam: hm.awayTeam.name,
          competition: hm.competitionName,
          crestHome: hm.homeTeam.crestUrl,
          crestAway: hm.awayTeam.crestUrl,
          scoreHome: hm.score.home,
          scoreAway: hm.score.away,
          status: hm.status,
        },
      });
    }
  }

  private registerSeed(
    type: PublicEntityType,
    preferredSlug: string,
    internalId: string,
    providerId?: string,
    extra: Partial<RegistryEntry> = {}
  ) {
    const idK = this.idKey(type, internalId);
    if (this.byInternalId.has(idK)) return;
    let slug = preferredSlug.toLowerCase().trim();
    const existing = this.byKey.get(this.entryKey(type, slug));
    if (existing && existing.internalId.toLowerCase() !== internalId.toLowerCase()) {
      slug = `${slug}-${createFootBuzzShortId(internalId)}`;
    }
    const entry: RegistryEntry = {
      type,
      slug,
      internalId,
      providerId,
      title: extra.title,
      date: extra.date,
      isHistorical: extra.isHistorical,
      meta: extra.meta,
      updatedAt: new Date().toISOString(),
    };
    this.byKey.set(this.entryKey(type, slug), entry);
    this.byInternalId.set(idK, entry);
    if (providerId) {
      this.byInternalId.set(this.idKey(type, providerId), entry);
    }
  }

  public registerMatch(match: Match): RegistryEntry {
    const slug = buildMatchSlugFromMatch(match);
    const provId = match.providerMatchId || match.id.replace(/^(espn-|fd-)/, '');
    return this.registerInternal('match', slug, match.id, provId, {
      title: `${match.homeTeam.name} vs ${match.awayTeam.name}`,
      date: match.date,
      isHistorical: Boolean(match.isHistorical),
      meta: {
        homeTeam: match.homeTeam.name,
        awayTeam: match.awayTeam.name,
        competition: match.competitionName,
        crestHome: match.homeTeam.crestUrl,
        crestAway: match.awayTeam.crestUrl,
        scoreHome: match.score.home,
        scoreAway: match.score.away,
        status: match.status,
      },
    });
  }

  public registerTeam(team: { id: string; name: string; providerId?: string }): RegistryEntry {
    return this.registerInternal('team', buildTeamSlug(team.name, team.id), team.id, team.providerId, {
      title: team.name,
    });
  }

  public registerPlayer(player: { id: string; name: string; providerId?: string }): RegistryEntry {
    return this.registerInternal('player', buildPlayerSlug(player.name, player.id), player.id, player.providerId, {
      title: player.name,
    });
  }

  public registerNews(article: FootballNewsItem): RegistryEntry {
    return this.registerInternal('news', buildNewsSlug(article), article.id, article.id, {
      title: article.headline,
      date: article.published?.slice(0, 10),
      meta: {
        externalUrl: article.url,
        description: article.description,
        imageUrl: article.imageUrl,
        published: article.published,
      },
    });
  }

  public lookupBySlug(type: PublicEntityType, slug: string): RegistryEntry | null {
    this.init();
    const clean = decodeURIComponent(String(slug || '')).toLowerCase().trim();
    const exact = this.byKey.get(this.entryKey(type, clean));
    if (exact) return exact;

    if (type === 'competition' || type === 'standings') {
      const comp = resolveCompetitionRecordBySlugOrId(clean);
      if (comp) {
        return {
          type,
          slug: comp.slug,
          internalId: comp.internalId || comp.slug,
          providerId: comp.providerSlug,
          title: comp.name,
          updatedAt: new Date().toISOString(),
        };
      }
    }
    if (type === 'team') {
      const matchedTeam = TEAMS_DATA.find(
        (t) =>
          buildTeamSlug(t.name, t.id) === clean ||
          buildTeamSlug(t.shortName || t.name, t.id) === clean
      );
      if (matchedTeam) {
        const canonical = this.byInternalId.get(this.idKey('team', matchedTeam.id));
        if (canonical) return canonical;
      }
    }
    return null;
  }

  public lookupByInternalId(type: PublicEntityType, rawId: string): RegistryEntry | null {
    this.init();
    const clean = decodeURIComponent(String(rawId || '')).trim();
    const stripped = clean.replace(/^(espn-|fd-)/i, '');
    return (
      this.byInternalId.get(this.idKey(type, clean)) ||
      this.byInternalId.get(this.idKey(type, stripped)) ||
      this.byInternalId.get(this.idKey(type, `espn-${stripped}`)) ||
      (type === 'competition' || type === 'standings'
        ? (() => {
            const comp = resolveCompetitionRecordBySlugOrId(clean);
            if (!comp) return null;
            return {
              type,
              slug: comp.slug,
              internalId: comp.internalId || comp.slug,
              providerId: comp.providerSlug,
              title: comp.name,
              updatedAt: new Date().toISOString(),
            };
          })()
        : null)
    );
  }

  public listEntriesByType(type: PublicEntityType, limit = 500): RegistryEntry[] {
    this.init();
    const out: RegistryEntry[] = [];
    for (const entry of this.byKey.values()) {
      if (entry.type === type) {
        out.push(entry);
        if (out.length >= limit) break;
      }
    }
    return out;
  }

  public getStats() {
    this.init();
    const counts: Record<string, number> = {};
    for (const entry of this.byKey.values()) {
      counts[entry.type] = (counts[entry.type] || 0) + 1;
    }
    return {
      total: this.byKey.size,
      counts,
      persistingToDisk: this.canPersist,
    };
  }
}

export const slugRegistry = new SlugRegistry();
