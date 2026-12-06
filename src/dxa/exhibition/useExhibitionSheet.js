// The item sheet, as a spec: what viewer-layout's `RecordView` renders on
// `/item/:id`. The mechanics — which language the record is read in, what
// is loaded for it, the glossary terms it reaches, how a field becomes a
// row, the credits, the citation, the related records — are the platform's.
// What is declared here is only what is an exhibition's: the field
// specification (legacy DatabaseItem.vue's `objectData`, field for field),
// the photos in their order, the related tile, and the citation whose
// project name follows an exhibition's own rule. Every label is an entry
// name, written out so the check that every name resolves can read it.
//
// Order and labels are the legacy sheet's. Empty values are dropped by the
// engine, as legacy's `filterData` did. `notice` and `notice_c` were never
// imported; `notice_b` is the image rights statement, imported as
// `extra.copyright` and rendered as the last row, where legacy put its own
// block. The labels are in the language the visitor reads the website in —
// where it differs from the record's (a deep link into a borrowed record in
// a language an exhibition does not offer) they fall back to English,
// which is where legacy pinned them anyway.
//
// Legacy shows both descriptions when both exist, with the short one
// collapsed behind a toggle (the view's, folded after the description);
// when only one exists it is relabelled plain "Description". EPM records
// are the common case of the latter.
//
// The artist's life data goes on a line under the artist, and the Period /
// Dynasty row is legacy's free-text line (`dynasty`); the record's linked
// dynasties stand in when it has none, and keep their own popouts
// (decision D5, inventory-app#2233).

import { artistLine, pictureCredits, picturesInLanguage, recordArtist } from '../../record/derivations.js'

/**
 * The exhibition's item-sheet spec, over its data layer's `data`.
 *
 * Reads `data.defaultLang`, `data.itemRoute`, `data.labelOf`,
 * `data.mdInline`, `data.mdStrip`, `data.partnerById`, `data.projectHomeSite`,
 * `data.projectName`, `data.tr`, `data.translations`. `config` carries
 * nothing today.
 */
export function useExhibitionSheet(data, config = {}) {
  void config
  const { defaultLang, itemRoute, labelOf, mdInline, mdStrip, partnerById, projectHomeSite, projectName, tr, translations } = data

  const bothDescriptions = (c) => Boolean(c.text.description) && Boolean(c.text.short_description)

  const dynastyNames = (c) =>
    (c.record.dynasty_ids ?? [])
      .map((id) => translations('dynasties', c.language)[id]?.name ?? '')
      .filter(Boolean)
      .join(', ')

  // Legacy's sheet printed a monument (a record with a `monumentId`) under
  // its own labels and with the rows only a monument has; an object keeps
  // the object's. Its architects row read "Architect(s) / Masterbuilder(s)"
  // for a Discover Islamic Art or Explore record and "Artists" otherwise.
  const monument = (c) => c.record.type === 'monument'
  const object = (c) => !monument(c)
  // A Discover Islamic Art record: its project is published on islamicart
  // (the manifest's home site; ISL and EPM, as legacy keyed it).
  const islamicArt = (c) => projectHomeSite(c.record) === 'islamicart'

  const fields = [
    { key: 'name', label: 'sheet.field.name', value: 'name', when: object },
    { key: 'monumentName', label: 'sheet.dxa.monumentName', value: 'name', when: monument },
    { key: 'aka', label: 'sheet.field.alsoKnownAs', value: 'alternate_name', when: object },
    { key: 'monumentAka', label: 'sheet.dxa.monumentAlsoKnownAs', value: 'alternate_name', when: monument },
    { key: 'location', label: 'sheet.field.location', value: (c) => [c.text.location, labelOf('countries', c.record.country_id)].filter(Boolean).join(', ') },
    // The holding museum, rendered by the wrapper's `museum` slot: the item's
    // holder text, then the partner it refers to (decision D3,
    // inventory-app#2015). The value is the partner's id when the package
    // carries the partner, otherwise the holder text, so the row stays for an
    // item whose holder has no partner page. A monument has no holding
    // museum: legacy printed its responsible institution as written.
    { key: 'museum', label: 'sheet.field.holdingMuseum', value: (c) => (partnerById.value.get(c.record.partner_id) ? c.record.partner_id : (c.text.holder ?? '')), render: 'custom', when: object },
    { key: 'institution', label: 'sheet.dxa.responsibleInstitution', value: (c) => c.text.institution || c.text.holder, when: monument },
    { key: 'originalOwner', label: 'sheet.field.originalOwner', value: 'initial_owner' },
    { key: 'currentOwner', label: 'sheet.field.currentOwner', value: 'owner' },
    { key: 'date', label: 'sheet.field.date', value: 'dates', when: object },
    { key: 'monumentDate', label: 'sheet.field.dateOfMonument', value: 'dates', when: monument },
    { key: 'architects', label: 'sheet.field.architects', value: 'architects', when: islamicArt },
    { key: 'monumentArtists', label: 'sheet.dxa.monumentArtists', value: 'architects', when: (c) => !islamicArt(c) },
    { key: 'artist', label: 'sheet.field.artists', value: (c) => artistLine(recordArtist(c.record, c.text), c.text, { style: 'line' }) },
    { key: 'scribe', label: 'sheet.field.scribe', value: 'scriber' },
    { key: 'workshop', label: 'sheet.field.workshop', value: 'workshop' },
    { key: 'type', label: 'sheet.field.type', value: 'type', when: object },
    { key: 'monumentType', label: 'sheet.dxa.monumentType', value: 'type', when: monument },
    { key: 'inventoryNumber', label: 'sheet.field.inventoryNumber', value: (c) => c.record.owner_reference },
    { key: 'materials', label: 'sheet.field.materials', value: (c) => c.text.materials, join: '; ' },
    { key: 'dimensions', label: 'sheet.field.dimensions', value: 'dimensions' },
    { key: 'dynasty', label: 'sheet.field.periodDynasty', value: (c) => c.text?.dynasty || dynastyNames(c) },
    { key: 'patrons', label: 'sheet.field.patrons', value: 'patrons' },
    { key: 'production', label: 'sheet.field.placeOfProduction', value: 'place_of_production' },
    { key: 'provenance', label: 'sheet.field.provenance', value: 'provenance' },
    { key: 'binding', label: 'sheet.field.binding', value: 'binding_desc' },
    { key: 'history', label: 'sheet.field.history', value: 'history', render: 'block' },
    { key: 'description', label: 'sheet.field.description', value: 'description', render: 'block' },
    // The only description there is, under the plain label; the toggled one
    // is the view's, folded after `description` when both exist.
    { key: 'shortDescription', label: 'sheet.field.description', value: 'short_description', render: 'block', when: (c) => !bothDescriptions(c) },
    { key: 'catalogue', label: 'sheet.field.catalogueLink', value: 'linkcatalogs', render: 'link' },
    { key: 'datation', label: 'sheet.field.datationMethod', value: 'method_for_datation', when: object },
    { key: 'monumentDatation', label: 'sheet.field.monumentDatationMethod', value: 'method_for_datation', when: monument },
    { key: 'obtention', label: 'sheet.field.obtentionMethod', value: 'obtention' },
    { key: 'provenanceMethod', label: 'sheet.field.provenanceMethod', value: 'method_for_provenance' },
    { key: 'bibliography', label: 'sheet.field.bibliography', value: 'bibliography', render: 'block' },
    { key: 'copyright', label: 'sheet.field.copyrightInformation', value: 'copyright', when: object },
    { key: 'monumentCopyright', label: 'sheet.dxa.monumentCopyrightInformation', value: 'copyright', when: monument },
  ]

  const itemSheet = {
    entity: 'items',
    translations: ['glossary', 'dynasties', 'partners'],
    // Credits are the sheet language's own: dxa-api read them from that
    // language's authors_objects rows (else the record's own credit column)
    // and printed nothing when it had neither. Each person is printed as its
    // SQL did, "Firstname LASTNAME" (`credit_names`, `creditLine`).
    creditNames: true,
    fields,
    layout: 'list',
    shortDescription: 'short_description',
    shortDescriptionAfter: 'description',
    // Only the pictures with a row in the sheet's language, as dxa-api listed them.
    media: (record, { language }) =>
      [...picturesInLanguage(record.images, language)]
        .sort((a, b) => (a.display_order ?? 0) - (b.display_order ?? 0))
        .map((p) => ({
          url: p.url,
          alt: labelOf('items', record.id),
          caption: p.captions?.[language] ?? '',
          ...pictureCredits(p, language),
        })),
    citation: {
      permalink: false,
      heading: 'record.citation.ofThisPage',
      // The manifest's own project name for this record, read in the
      // record's own display language, not the site's active one — a
      // record legacy left nameless (the Explore monuments database) still
      // cites nothing.
      project: (record, { language }) => projectName(record, language),
    },
    related: {
      variant: 'grid',
      heading: 'exhibition.related.objects',
      actionLabel: 'catalogue.results.seeDatabaseEntry',
      // In the sheet's language when the related record has it, in the main
      // language otherwise, as legacy's relatedObjectsMainLanguage did.
      record: ({ record: other, justification }, { language = defaultLang } = {}) => ({
        id: other.id,
        image: other.images?.[0]?.url ?? '',
        imageAlt: labelOf('items', other.id),
        name: mdInline(translations('items', language)[other.id]?.name ?? tr('items', other.id, defaultLang).name ?? other.internal_name ?? ''),
        meta: [labelOf('countries', other.country_id), justification ? mdStrip(justification) : ''].filter(Boolean),
        to: itemRoute(other),
      }),
    },
    route: 'item',
  }

  return { itemSheet }
}
