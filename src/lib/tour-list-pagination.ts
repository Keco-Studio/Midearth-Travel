export type TourListPagination = {
  current: number;
  pageSize: number;
};

const DEFAULT_TOUR_LIST_PAGE = 1;
const DEFAULT_TOUR_LIST_PAGE_SIZE = 20;
const CMS_TOPBAR_HEIGHT = 56;
const TOUR_LIST_TOP_SCROLLBAR_HEIGHT = 36;

export function getTourListStickyHeaderOffset(
  hasHorizontalScrollbar: boolean,
): number {
  return CMS_TOPBAR_HEIGHT +
    (hasHorizontalScrollbar ? TOUR_LIST_TOP_SCROLLBAR_HEIGHT : 0);
}

export function createTourListPagination(): TourListPagination {
  return {
    current: DEFAULT_TOUR_LIST_PAGE,
    pageSize: DEFAULT_TOUR_LIST_PAGE_SIZE,
  };
}

export function updateTourListPagination(
  page: number,
  pageSize: number,
): TourListPagination {
  return {
    current: isPositiveInteger(page) ? page : DEFAULT_TOUR_LIST_PAGE,
    pageSize: isPositiveInteger(pageSize)
      ? pageSize
      : DEFAULT_TOUR_LIST_PAGE_SIZE,
  };
}

function isPositiveInteger(value: number): boolean {
  return Number.isInteger(value) && value > 0;
}
