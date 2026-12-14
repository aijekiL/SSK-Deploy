export function isOnSiteStaff(staff) {
  const status = Number(staff?.status ?? staff?.Status)
  // In-site list must follow backend status semantics only.
  return !Number.isNaN(status) && status === 2
}
