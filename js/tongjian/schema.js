/**
 * Tongjian Atlas Core Data Contract & Runtime Schema Validators
 * Pure zero-dependency ES/JS (UMD: works in Browser as window.TongjianSchema and in Node via CommonJS).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.TongjianSchema = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const YEAR_MIN = -403;
  const YEAR_MAX = 2026;
  const VOLUME_MIN = 1;
  const VOLUME_MAX = 294;
  const SHORT_TITLE_MIN_LEN = 2;
  const SHORT_TITLE_MAX_LEN = 14;

  const SEGMENT_TYPES = Object.freeze(['text', 'hu_note']);
  const PLACE_STATUSES = Object.freeze(['verified', 'auto', 'ambiguous']);
  const PATCH_MODES = Object.freeze(['polygon', 'halo']);
  const PERSON_ALIAS_KINDS = Object.freeze([
    'posthumous',
    'clan_name',
    'alternate_record',
    'taboo_or_variant',
    'courtesy',
    'title_name',
    'short_name',
  ]);
  const PERSON_RELATION_KINDS = Object.freeze([
    'monarch_minister',
    'guest_advisor',
    'teacher_student',
    'kin',
    'ally',
    'rival',
    'recommended',
    'colleague',
    'successor',
    'commentary',
  ]);

  const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
  const FUNC_COLOR_RE = /^(?:rgb|rgba|hsl|hsla)\(\s*[0-9.,%\s/]+\)$/i;
  const SHORT_TITLE_CTRL_RE = /[\r\n\t]/;
  const SHORT_TITLE_EDGE_PUNCT_RE = /^[：:、，,；;·]|[：:、，,；;·]$/;

  function isPlainObject(val) {
    return val !== null && typeof val === 'object' && !Array.isArray(val);
  }

  function isNonEmptyString(val) {
    return typeof val === 'string' && val.trim().length > 0;
  }

  function isValidColor(val) {
    if (!isNonEmptyString(val)) return false;
    const s = val.trim();
    return HEX_COLOR_RE.test(s) || FUNC_COLOR_RE.test(s);
  }

  function isValidHistoricalYear(val) {
    return (
      typeof val === 'number' &&
      Number.isInteger(val) &&
      val !== 0 &&
      val >= YEAR_MIN &&
      val <= YEAR_MAX
    );
  }

  function resolveBeatBaseMapYear(beat) {
    if (!isPlainObject(beat)) return null;
    if (isValidHistoricalYear(beat.baseMapYear)) return beat.baseMapYear;
    if (isValidHistoricalYear(beat.year)) return beat.year;
    return null;
  }

  function isValidCoord(val) {
    if (!Array.isArray(val) || val.length !== 2) return false;
    const lng = val[0];
    const lat = val[1];
    return (
      typeof lng === 'number' &&
      typeof lat === 'number' &&
      Number.isFinite(lng) &&
      Number.isFinite(lat) &&
      lng >= -180 &&
      lng <= 180 &&
      lat >= -90 &&
      lat <= 90
    );
  }

  function validateTextSegment(seg, path, errors) {
    if (!isPlainObject(seg)) {
      errors.push(`${path}: must be an object`);
      return;
    }
    if (!SEGMENT_TYPES.includes(seg.type)) {
      errors.push(`${path}.type: must be one of ${SEGMENT_TYPES.join(' | ')}`);
    }
    if (!isNonEmptyString(seg.content)) {
      errors.push(`${path}.content: must be a non-empty string`);
    }
  }

  function validatePlaceRef(place, path, errors) {
    if (!isPlainObject(place)) {
      errors.push(`${path}: must be an object`);
      return;
    }
    if (!isNonEmptyString(place.name)) {
      errors.push(`${path}.name: must be a non-empty string`);
    }
    if (!PLACE_STATUSES.includes(place.status)) {
      errors.push(`${path}.status: must be one of ${PLACE_STATUSES.join(' | ')}`);
    }
    if (place.resolvedCoord !== undefined && !isValidCoord(place.resolvedCoord)) {
      errors.push(`${path}.resolvedCoord: must be a valid [lng, lat] numeric tuple`);
    }
  }

  function validateTerritoryPatch(patch, path, errors) {
    if (!isPlainObject(patch)) {
      errors.push(`${path}: must be an object`);
      return;
    }
    if (!isNonEmptyString(patch.id)) {
      errors.push(`${path}.id: must be a non-empty string`);
    }
    if (!isNonEmptyString(patch.label)) {
      errors.push(`${path}.label: must be a non-empty string`);
    }
    if (!isNonEmptyString(patch.fromFaction)) {
      errors.push(`${path}.fromFaction: must be a non-empty string`);
    }
    if (!isNonEmptyString(patch.toFaction)) {
      errors.push(`${path}.toFaction: must be a non-empty string`);
    }
    if (!isValidColor(patch.tint)) {
      errors.push(`${path}.tint: must be a valid CSS color string (e.g. #3d3934)`);
    }
    if (patch.note !== undefined && typeof patch.note !== 'string') {
      errors.push(`${path}.note: must be a string when provided`);
    }
    if (patch.settledUntilYear !== undefined && !isValidHistoricalYear(patch.settledUntilYear)) {
      errors.push(`${path}.settledUntilYear: must be a valid historical year when provided`);
    }
    if (patch.prespoilerFromYear !== undefined && !isValidHistoricalYear(patch.prespoilerFromYear)) {
      errors.push(`${path}.prespoilerFromYear: must be a valid historical year when provided`);
    }

    if (!PATCH_MODES.includes(patch.mode)) {
      errors.push(`${path}.mode: must be one of ${PATCH_MODES.join(' | ')}`);
      return;
    }

    const hasPolygon = patch.polygon !== undefined;
    const hasCenterPlace = patch.centerPlace !== undefined;
    const hasRadiusKm = patch.radiusKm !== undefined;

    if (patch.mode === 'polygon') {
      if (!hasPolygon) {
        errors.push(`${path}.polygon: required when mode is "polygon"`);
      } else if (!Array.isArray(patch.polygon) || patch.polygon.length < 3) {
        errors.push(`${path}.polygon: must contain at least 3 [lng, lat] points`);
      } else {
        for (let i = 0; i < patch.polygon.length; i++) {
          if (!isValidCoord(patch.polygon[i])) {
            errors.push(`${path}.polygon[${i}]: must be a valid [lng, lat] coordinate`);
          }
        }
      }
      if (hasCenterPlace) {
        errors.push(`${path}.centerPlace: must not be set when mode is "polygon" (mutually exclusive with polygon)`);
      }
      if (hasRadiusKm) {
        errors.push(`${path}.radiusKm: must not be set when mode is "polygon"`);
      }
    } else if (patch.mode === 'halo') {
      if (!hasCenterPlace || !isNonEmptyString(patch.centerPlace)) {
        errors.push(`${path}.centerPlace: non-empty string required when mode is "halo"`);
      }
      if (hasPolygon) {
        errors.push(`${path}.polygon: must not be set when mode is "halo" (mutually exclusive with centerPlace)`);
      }
      if (hasRadiusKm) {
        if (typeof patch.radiusKm !== 'number' || !Number.isFinite(patch.radiusKm) || patch.radiusKm <= 0) {
          errors.push(`${path}.radiusKm: must be a positive finite number when provided`);
        }
      }
    }
  }

  function validateBattleArrow(arrow, path, errors) {
    if (!isPlainObject(arrow)) {
      errors.push(`${path}: must be an object`);
      return;
    }
    if (!isNonEmptyString(arrow.faction)) {
      errors.push(`${path}.faction: must be a non-empty string`);
    }
    if (!isValidColor(arrow.tint)) {
      errors.push(`${path}.tint: must be a valid CSS color string`);
    }
    if (!isNonEmptyString(arrow.fromPlace)) {
      errors.push(`${path}.fromPlace: must be a non-empty string`);
    }
    if (!isNonEmptyString(arrow.toPlace)) {
      errors.push(`${path}.toPlace: must be a non-empty string`);
    }
    if (
      isNonEmptyString(arrow.fromPlace) &&
      isNonEmptyString(arrow.toPlace) &&
      arrow.fromPlace.trim() === arrow.toPlace.trim()
    ) {
      errors.push(`${path}: fromPlace and toPlace must not be identical`);
    }
    if (arrow.label !== undefined && typeof arrow.label !== 'string') {
      errors.push(`${path}.label: must be a string when provided`);
    }
  }

  function validateBeat(beat, path) {
    const prefix = path || 'beat';
    const errors = [];
    if (!isPlainObject(beat)) {
      return { valid: false, errors: [`${prefix}: must be an object`] };
    }

    if (!isNonEmptyString(beat.id)) {
      errors.push(`${prefix}.id: must be a non-empty string`);
    }
    if (
      typeof beat.volume !== 'number' ||
      !Number.isInteger(beat.volume) ||
      beat.volume < VOLUME_MIN ||
      beat.volume > VOLUME_MAX
    ) {
      errors.push(`${prefix}.volume: must be an integer between ${VOLUME_MIN} and ${VOLUME_MAX}`);
    }
    if (!isValidHistoricalYear(beat.year)) {
      errors.push(`${prefix}.year: must be a non-zero integer between ${YEAR_MIN} and ${YEAR_MAX}`);
    }
    if (beat.baseMapYear !== undefined && !isValidHistoricalYear(beat.baseMapYear)) {
      errors.push(`${prefix}.baseMapYear: must be a non-zero integer between ${YEAR_MIN} and ${YEAR_MAX} when provided`);
    }
    if (!isNonEmptyString(beat.eraLabel)) {
      errors.push(`${prefix}.eraLabel: must be a non-empty string`);
    }
    if (!isNonEmptyString(beat.title)) {
      errors.push(`${prefix}.title: must be a non-empty string`);
    }
    if (beat.shortTitle !== undefined) {
      if (typeof beat.shortTitle !== 'string') {
        errors.push(`${prefix}.shortTitle: must be a string when provided`);
      } else {
        const trimmedShort = beat.shortTitle.trim();
        if (SHORT_TITLE_CTRL_RE.test(beat.shortTitle)) {
          errors.push(`${prefix}.shortTitle: must not contain control characters`);
        }
        if (trimmedShort.length < SHORT_TITLE_MIN_LEN || trimmedShort.length > SHORT_TITLE_MAX_LEN) {
          errors.push(
            `${prefix}.shortTitle: trimmed length must be between ${SHORT_TITLE_MIN_LEN} and ${SHORT_TITLE_MAX_LEN} characters`
          );
        } else if (SHORT_TITLE_EDGE_PUNCT_RE.test(trimmedShort)) {
          errors.push(`${prefix}.shortTitle: must not start or end with dangling punctuation`);
        }
      }
    }

    if (!Array.isArray(beat.segments) || beat.segments.length === 0) {
      errors.push(`${prefix}.segments: must be a non-empty array`);
    } else {
      let hasTextSeg = false;
      for (let i = 0; i < beat.segments.length; i++) {
        validateTextSegment(beat.segments[i], `${prefix}.segments[${i}]`, errors);
        if (beat.segments[i] && beat.segments[i].type === 'text') {
          hasTextSeg = true;
        }
      }
      if (!hasTextSeg) {
        errors.push(`${prefix}.segments: must include at least one "text" segment`);
      }
    }

    if (beat.translation !== undefined && typeof beat.translation !== 'string') {
      errors.push(`${prefix}.translation: must be a string when provided`);
    }

    if (!Array.isArray(beat.places)) {
      errors.push(`${prefix}.places: must be an array`);
    } else {
      for (let i = 0; i < beat.places.length; i++) {
        validatePlaceRef(beat.places[i], `${prefix}.places[${i}]`, errors);
      }
    }

    if (beat.territoryPatches !== undefined) {
      if (!Array.isArray(beat.territoryPatches)) {
        errors.push(`${prefix}.territoryPatches: must be an array when provided`);
      } else {
        const patchIds = new Set();
        for (let i = 0; i < beat.territoryPatches.length; i++) {
          const p = beat.territoryPatches[i];
          validateTerritoryPatch(p, `${prefix}.territoryPatches[${i}]`, errors);
          if (p && isNonEmptyString(p.id)) {
            if (patchIds.has(p.id)) {
              errors.push(`${prefix}.territoryPatches[${i}].id: duplicate patch id "${p.id}"`);
            }
            patchIds.add(p.id);
          }
        }
      }
    }

    if (beat.arrows !== undefined) {
      if (!Array.isArray(beat.arrows)) {
        errors.push(`${prefix}.arrows: must be an array when provided`);
      } else {
        for (let i = 0; i < beat.arrows.length; i++) {
          validateBattleArrow(beat.arrows[i], `${prefix}.arrows[${i}]`, errors);
        }
      }
    }

    if (beat.persons !== undefined) {
      if (!Array.isArray(beat.persons)) {
        errors.push(`${prefix}.persons: must be an array when provided`);
      } else {
        for (let i = 0; i < beat.persons.length; i++) {
          const pr = beat.persons[i];
          const pPath = `${prefix}.persons[${i}]`;
          if (!isPlainObject(pr)) {
            errors.push(`${pPath}: must be an object`);
            continue;
          }
          if (!isNonEmptyString(pr.personId)) {
            errors.push(`${pPath}.personId: must be a non-empty string`);
          }
          if (pr.surfaceForms !== undefined) {
            if (!Array.isArray(pr.surfaceForms)) {
              errors.push(`${pPath}.surfaceForms: must be an array of strings when provided`);
            } else {
              for (let k = 0; k < pr.surfaceForms.length; k++) {
                if (!isNonEmptyString(pr.surfaceForms[k])) {
                  errors.push(`${pPath}.surfaceForms[${k}]: must be a non-empty string`);
                }
              }
            }
          }
          if (pr.excludeForms !== undefined) {
            if (!Array.isArray(pr.excludeForms)) {
              errors.push(`${pPath}.excludeForms: must be an array of strings when provided`);
            } else {
              for (let k = 0; k < pr.excludeForms.length; k++) {
                if (!isNonEmptyString(pr.excludeForms[k])) {
                  errors.push(`${pPath}.excludeForms[${k}]: must be a non-empty string`);
                }
              }
            }
          }
          if (pr.roleInBeat !== undefined && typeof pr.roleInBeat !== 'string') {
            errors.push(`${pPath}.roleInBeat: must be a string when provided`);
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  function extractBeatsFromVolume(input) {
    if (Array.isArray(input)) {
      return { beats: input, errors: [] };
    }
    if (isPlainObject(input)) {
      const errors = [];
      if (
        input.volume !== undefined &&
        (typeof input.volume !== 'number' ||
          !Number.isInteger(input.volume) ||
          input.volume < VOLUME_MIN ||
          input.volume > VOLUME_MAX)
      ) {
        errors.push(`volume: must be an integer between ${VOLUME_MIN} and ${VOLUME_MAX}`);
      }
      if (input.title !== undefined && !isNonEmptyString(input.title)) {
        errors.push('title: must be a non-empty string when provided');
      }
      if (!Array.isArray(input.beats)) {
        errors.push('beats: must be an array of TongjianBeat');
        return { beats: null, errors };
      }
      return { beats: input.beats, errors };
    }
    return { beats: null, errors: ['root: must be a TongjianBeat[] array or { beats: TongjianBeat[] } object'] };
  }

  function validateVolume(input) {
    const extracted = extractBeatsFromVolume(input);
    const errors = extracted.errors.slice();
    const beats = extracted.beats;

    if (!beats) {
      return { valid: false, errors, beatCount: 0 };
    }
    if (beats.length === 0) {
      errors.push('beats: must contain at least 1 beat');
      return { valid: false, errors, beatCount: 0 };
    }

    const seenIds = new Set();
    for (let i = 0; i < beats.length; i++) {
      const res = validateBeat(beats[i], `beats[${i}]`);
      if (!res.valid) {
        for (let j = 0; j < res.errors.length; j++) {
          errors.push(res.errors[j]);
        }
      }
      if (beats[i] && isNonEmptyString(beats[i].id)) {
        if (seenIds.has(beats[i].id)) {
          errors.push(`beats[${i}].id: duplicate beat id "${beats[i].id}"`);
        }
        seenIds.add(beats[i].id);
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      beatCount: beats.length,
    };
  }

  function validateFactionWiki(wiki, path) {
    const prefix = path || 'factionWiki';
    const errors = [];
    if (!isPlainObject(wiki)) {
      return { valid: false, errors: [`${prefix}: must be an object`] };
    }

    if (!isNonEmptyString(wiki.factionId)) {
      errors.push(`${prefix}.factionId: must be a non-empty string`);
    }
    if (!isNonEmptyString(wiki.title)) {
      errors.push(`${prefix}.title: must be a non-empty string`);
    }
    if (wiki.genealogyKey !== undefined && !isNonEmptyString(wiki.genealogyKey)) {
      errors.push(`${prefix}.genealogyKey: must be a non-empty string when provided`);
    }

    if (!Array.isArray(wiki.jishibenmo)) {
      errors.push(`${prefix}.jishibenmo: must be an array`);
    } else {
      for (let i = 0; i < wiki.jishibenmo.length; i++) {
        const entry = wiki.jishibenmo[i];
        const ePath = `${prefix}.jishibenmo[${i}]`;
        if (!isPlainObject(entry)) {
          errors.push(`${ePath}: must be an object`);
          continue;
        }
        if (!isNonEmptyString(entry.title)) {
          errors.push(`${ePath}.title: must be a non-empty string`);
        }
        if (!isValidHistoricalYear(entry.yearStart)) {
          errors.push(`${ePath}.yearStart: must be a non-zero integer between ${YEAR_MIN} and ${YEAR_MAX}`);
        }
        if (!isValidHistoricalYear(entry.yearEnd)) {
          errors.push(`${ePath}.yearEnd: must be a non-zero integer between ${YEAR_MIN} and ${YEAR_MAX}`);
        }
        if (
          isValidHistoricalYear(entry.yearStart) &&
          isValidHistoricalYear(entry.yearEnd) &&
          entry.yearStart > entry.yearEnd
        ) {
          errors.push(`${ePath}: yearStart (${entry.yearStart}) must be <= yearEnd (${entry.yearEnd})`);
        }
        if (!isNonEmptyString(entry.summary)) {
          errors.push(`${ePath}.summary: must be a non-empty string`);
        }
        if (!Array.isArray(entry.relatedBeatIds)) {
          errors.push(`${ePath}.relatedBeatIds: must be an array of beat IDs`);
        } else {
          for (let k = 0; k < entry.relatedBeatIds.length; k++) {
            if (!isNonEmptyString(entry.relatedBeatIds[k])) {
              errors.push(`${ePath}.relatedBeatIds[${k}]: must be a non-empty string`);
            }
          }
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  function validateFactionWikiCollection(input) {
    const list = Array.isArray(input)
      ? input
      : isPlainObject(input) && Array.isArray(input.factions)
        ? input.factions
        : null;

    if (!list) {
      return {
        valid: false,
        errors: ['root: must be a FactionWiki[] array or { factions: FactionWiki[] } object'],
        factionCount: 0,
      };
    }

    const errors = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const res = validateFactionWiki(list[i], `factions[${i}]`);
      if (!res.valid) {
        for (let j = 0; j < res.errors.length; j++) {
          errors.push(res.errors[j]);
        }
      }
      if (list[i] && isNonEmptyString(list[i].factionId)) {
        if (seen.has(list[i].factionId)) {
          errors.push(`factions[${i}].factionId: duplicate factionId "${list[i].factionId}"`);
        }
        seen.add(list[i].factionId);
      }
    }

    return { valid: errors.length === 0, errors, factionCount: list.length };
  }

  function validatePersonProfile(person, path) {
    const prefix = path || 'person';
    const errors = [];
    if (!isPlainObject(person)) {
      return { valid: false, errors: [`${prefix}: must be an object`] };
    }

    if (!isNonEmptyString(person.id)) {
      errors.push(`${prefix}.id: must be a non-empty string`);
    }
    if (!isNonEmptyString(person.canonicalName)) {
      errors.push(`${prefix}.canonicalName: must be a non-empty string`);
    }
    if (!isNonEmptyString(person.factionId)) {
      errors.push(`${prefix}.factionId: must be a non-empty string`);
    }
    if (!isNonEmptyString(person.factionLabel)) {
      errors.push(`${prefix}.factionLabel: must be a non-empty string`);
    }
    if (!isNonEmptyString(person.summary)) {
      errors.push(`${prefix}.summary: must be a non-empty string`);
    }
    if (person.scholarlyNotes !== undefined && typeof person.scholarlyNotes !== 'string') {
      errors.push(`${prefix}.scholarlyNotes: must be a string when provided`);
    }
    if (person.upstreamPersonKey !== undefined && !isNonEmptyString(person.upstreamPersonKey)) {
      errors.push(`${prefix}.upstreamPersonKey: must be a non-empty string when provided`);
    }

    if (!Array.isArray(person.roles) || person.roles.length === 0) {
      errors.push(`${prefix}.roles: must be a non-empty string array`);
    } else {
      for (let i = 0; i < person.roles.length; i++) {
        if (!isNonEmptyString(person.roles[i])) {
          errors.push(`${prefix}.roles[${i}]: must be a non-empty string`);
        }
      }
    }

    if (!Array.isArray(person.autoMatchForms)) {
      errors.push(`${prefix}.autoMatchForms: must be an array of strings`);
    } else {
      for (let i = 0; i < person.autoMatchForms.length; i++) {
        if (!isNonEmptyString(person.autoMatchForms[i])) {
          errors.push(`${prefix}.autoMatchForms[${i}]: must be a non-empty string`);
        }
      }
    }

    if (person.aliases !== undefined) {
      if (!Array.isArray(person.aliases)) {
        errors.push(`${prefix}.aliases: must be an array when provided`);
      } else {
        for (let i = 0; i < person.aliases.length; i++) {
          const a = person.aliases[i];
          const aPath = `${prefix}.aliases[${i}]`;
          if (!isPlainObject(a)) {
            errors.push(`${aPath}: must be an object`);
            continue;
          }
          if (!isNonEmptyString(a.name)) {
            errors.push(`${aPath}.name: must be a non-empty string`);
          }
          if (!PERSON_ALIAS_KINDS.includes(a.kind)) {
            errors.push(`${aPath}.kind: must be one of ${PERSON_ALIAS_KINDS.join(' | ')}`);
          }
          if (a.note !== undefined && typeof a.note !== 'string') {
            errors.push(`${aPath}.note: must be a string when provided`);
          }
        }
      }
    }

    if (person.relations !== undefined) {
      if (!Array.isArray(person.relations)) {
        errors.push(`${prefix}.relations: must be an array when provided`);
      } else {
        for (let i = 0; i < person.relations.length; i++) {
          const r = person.relations[i];
          const rPath = `${prefix}.relations[${i}]`;
          if (!isPlainObject(r)) {
            errors.push(`${rPath}: must be an object`);
            continue;
          }
          if (!isNonEmptyString(r.targetId)) {
            errors.push(`${rPath}.targetId: must be a non-empty string`);
          }
          if (!isNonEmptyString(r.label)) {
            errors.push(`${rPath}.label: must be a non-empty string`);
          }
          if (!PERSON_RELATION_KINDS.includes(r.kind)) {
            errors.push(`${rPath}.kind: must be one of ${PERSON_RELATION_KINDS.join(' | ')}`);
          }
        }
      }
    }

    if (person.clan !== undefined && !isPlainObject(person.clan)) {
      errors.push(`${prefix}.clan: must be an object when provided`);
    }

    if (person.activeVolumes !== undefined) {
      if (!Array.isArray(person.activeVolumes) || person.activeVolumes.length === 0) {
        errors.push(
          `${prefix}.activeVolumes: must be a non-empty array of unique integers between ${VOLUME_MIN} and ${VOLUME_MAX}`
        );
      } else {
        const seenVols = new Set();
        for (let i = 0; i < person.activeVolumes.length; i++) {
          const v = person.activeVolumes[i];
          if (typeof v !== 'number' || !Number.isInteger(v) || v < VOLUME_MIN || v > VOLUME_MAX) {
            errors.push(`${prefix}.activeVolumes[${i}]: must be an integer between ${VOLUME_MIN} and ${VOLUME_MAX}`);
          } else if (seenVols.has(v)) {
            errors.push(`${prefix}.activeVolumes[${i}]: duplicate volume number ${v}`);
          } else {
            seenVols.add(v);
          }
        }
      }
    }

    if (!Array.isArray(person.relatedBeatIds)) {
      errors.push(`${prefix}.relatedBeatIds: must be an array of beat IDs`);
    } else {
      for (let i = 0; i < person.relatedBeatIds.length; i++) {
        if (!isNonEmptyString(person.relatedBeatIds[i])) {
          errors.push(`${prefix}.relatedBeatIds[${i}]: must be a non-empty string`);
        }
      }
    }

    return { valid: errors.length === 0, errors };
  }

  function validatePersonWikiCollection(input) {
    const list = Array.isArray(input)
      ? input
      : isPlainObject(input) && Array.isArray(input.persons)
        ? input.persons
        : null;

    if (!list) {
      return {
        valid: false,
        errors: ['root: must be a PersonProfile[] array or { persons: PersonProfile[] } object'],
        personCount: 0,
      };
    }

    const errors = [];
    const seen = new Set();
    for (let i = 0; i < list.length; i++) {
      const res = validatePersonProfile(list[i], `persons[${i}]`);
      if (!res.valid) {
        for (let j = 0; j < res.errors.length; j++) {
          errors.push(res.errors[j]);
        }
      }
      if (list[i] && isNonEmptyString(list[i].id)) {
        if (seen.has(list[i].id)) {
          errors.push(`persons[${i}].id: duplicate person id "${list[i].id}"`);
        }
        seen.add(list[i].id);
      }
    }

    return { valid: errors.length === 0, errors, personCount: list.length };
  }

  return {
    YEAR_MIN,
    YEAR_MAX,
    VOLUME_MIN,
    VOLUME_MAX,
    SHORT_TITLE_MIN_LEN,
    SHORT_TITLE_MAX_LEN,
    SEGMENT_TYPES,
    PLACE_STATUSES,
    PATCH_MODES,
    PERSON_ALIAS_KINDS,
    PERSON_RELATION_KINDS,
    isValidColor,
    isValidHistoricalYear,
    resolveBeatBaseMapYear,
    isValidCoord,
    validateBeat,
    validateVolume,
    validateFactionWiki,
    validateFactionWikiCollection,
    validatePersonProfile,
    validatePersonWikiCollection,
  };
});
