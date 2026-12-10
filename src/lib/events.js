export const PALETTE_EVENT = "omj:palette";
export const BOOT_DONE_EVENT = "omj:booted";
export const PAGE_EVENT = "omj:page";
export const PACK_BOOT_EVENT = "omj:pack-boot";
export const CONTACT_EVENT = "omj:contact";
export const CHOOSER_EVENT = "omj:chooser";

/** Ask for the contact panel. The ask is remembered until the panel picks it up, so a click that lands
 *  before ContactHost has mounted (slow phones) still opens it instead of firing into nothing. */
export function requestContact() {
  window.__omjContactWanted = true;
  window.dispatchEvent(new Event(CONTACT_EVENT));
}
