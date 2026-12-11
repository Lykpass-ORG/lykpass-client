export interface AttendeeRow {
  code: string; name: string; email: string
  tierId: string; tierName: string
  party: string; partyLabel: string
  source: 'ticket' | 'guestlist' | 'sample'
  bookedBy?: string; note?: string
  status: 'valid' | 'refund-requested' | 'refunded'
}
