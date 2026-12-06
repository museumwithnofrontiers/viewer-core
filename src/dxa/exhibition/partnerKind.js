// Which partners an exhibition opens as institutions (monument owners).
//
// Legacy's exhibitions client listed every owner once (MWNF-621) and opened
// an institution's pages only for a monument owner of the mwnf3 databases;
// a Sharing History partner stayed a partner whatever it held, though the
// inventory types one holding monuments as an institution. The package says
// both things without a legacy key: the partner's `type`, and the site its
// own project is published on (`manifest.projects[own_project.id].home_site`).
// The same rule picks the badge's role (viewer-layout's partnerBadge.js):
// an institution's role is its own role in the exhibition's project.

/** True for a partner an exhibition opens as an institution. */
export function isMonumentOwner(partner, manifest) {
  if (partner?.type !== 'institution') return false
  const ownProject = partner.own_project?.id
  return manifest?.projects?.[ownProject]?.home_site !== 'sharinghistory'
}
