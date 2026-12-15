export const TOUR_DEPARTURE_STATUSES = [
  "accepting",
  "limited",
  "soldOut",
  "upcoming",
  "inquiry",
] as const;

export type TourDepartureStatus = (typeof TOUR_DEPARTURE_STATUSES)[number];

export type TourDeparture = {
  id: string;
  date: string;
  status: TourDepartureStatus;
  statusVisible: boolean;
  remainingSeats?: number;
};
