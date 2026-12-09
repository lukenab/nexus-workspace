import type { PageId } from "@/types/nexus";

/**
 * The pages where a click on the empty background enters scenic mode: the panels and the sidebar go away and the scene is all there is (Esc, the button "Hiện giao diện" or another click bring them back).
 * Relax is where it began; Cài đặt has it so a scene (and the level of motion) can be looked at as it will be, without leaving the page where it is chosen. Only Relax has the big clock.
 */
export const SCENIC_PAGES: readonly PageId[] = ["relax", "settings"];

export const canScenic = (page: PageId): boolean => SCENIC_PAGES.includes(page);
