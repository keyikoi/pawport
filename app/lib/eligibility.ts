export type CoverageType = 'origin_whitelist' | 'route_table' | 'blanket_disallowed';

export type WeightConstraintType =
  | 'explicit_kg'
  | 'advisory_kg'
  | 'by_carrier_size_only'
  | 'by_box_plus_kg';

export type FlightRoutingAllowed =
  | 'direct_only'
  | 'direct_plus_domestic_stopover'
  | 'unrestricted';

export type Species = 'dog' | 'cat' | 'rabbit' | 'turtle' | 'bird';

export interface CarrierDim {
  w: number;
  d: number;
  h: number;
}

export interface ExclusionRule {
  excluded_destination_airports: string[];
  reason: string;
}

export interface AirlinePolicy {
  airline_code: string;
  airline_name: string;
  cabin_allowed: boolean;
  coverage_type: CoverageType;
  origins: string[];
  destination_exclusions: ExclusionRule[];
  route_table_origins?: string[];
  cabin_weight_max_kg: number | null;
  weight_constraint_type: WeightConstraintType;
  cabin_carrier_unstowed_max: CarrierDim;
  cabin_carrier_stowed_max: CarrierDim | null;
  flight_routing_allowed: FlightRoutingAllowed;
  cabin_species_accepted: Species[];
  cabin_pets_per_passenger: number;
  policy_source_url?: string;
  notes?: string;
}

export interface PetTrip {
  origin: string;
  destination: string;
  species: Species;
  pet_weight_kg: number;
  carrier_weight_kg: number;
  carrier_dim_cm: CarrierDim;
  needs_stowed_seat: boolean;
  flight_routing: 'direct' | 'domestic_stopover' | 'international_stopover' | 'transfer';
}

export type EligibilityStatus =
  | 'allowed'
  | 'not_supported_blanket'
  | 'origin_not_supported'
  | 'destination_excluded'
  | 'route_not_in_table'
  | 'over_weight'
  | 'over_carrier_size'
  | 'species_not_accepted'
  | 'routing_not_allowed'
  | 'cabin_not_allowed';

export type EligibilityWarning = 'exceeds_advisory_weight';

export interface EligibilityResult {
  airline: string;
  status: EligibilityStatus;
  warnings?: EligibilityWarning[];
  details?: {
    max_kg?: number;
    advisory_kg?: number;
    max_carrier?: CarrierDim;
    accepted_species?: Species[];
    exclusion_reason?: string;
  };
}

export function isEligible(airline: AirlinePolicy, trip: PetTrip): EligibilityResult {
  if (!airline.cabin_allowed) return { airline: airline.airline_code, status: 'cabin_not_allowed' };

  switch (airline.coverage_type) {
    case 'blanket_disallowed':
      return { airline: airline.airline_code, status: 'not_supported_blanket' };
    case 'origin_whitelist':
      if (!airline.origins.includes(trip.origin)) {
        return { airline: airline.airline_code, status: 'origin_not_supported' };
      }
      for (const rule of airline.destination_exclusions) {
        if (rule.excluded_destination_airports.includes(trip.destination)) {
          return {
            airline: airline.airline_code,
            status: 'destination_excluded',
            details: { exclusion_reason: rule.reason },
          };
        }
      }
      break;
    case 'route_table':
      if (!airline.route_table_origins?.includes(trip.origin)) {
        return { airline: airline.airline_code, status: 'route_not_in_table' };
      }
      break;
  }

  if (!airline.cabin_species_accepted.includes(trip.species)) {
    return {
      airline: airline.airline_code,
      status: 'species_not_accepted',
      details: { accepted_species: airline.cabin_species_accepted },
    };
  }

  if (!isRoutingAllowed(airline.flight_routing_allowed, trip.flight_routing)) {
    return { airline: airline.airline_code, status: 'routing_not_allowed' };
  }

  const warnings: EligibilityWarning[] = [];
  const totalWeight = trip.pet_weight_kg + trip.carrier_weight_kg;

  switch (airline.weight_constraint_type) {
    case 'explicit_kg':
    case 'by_box_plus_kg':
      if (airline.cabin_weight_max_kg !== null && totalWeight > airline.cabin_weight_max_kg) {
        return {
          airline: airline.airline_code,
          status: 'over_weight',
          details: { max_kg: airline.cabin_weight_max_kg },
        };
      }
      break;
    case 'advisory_kg':
      if (airline.cabin_weight_max_kg !== null && totalWeight > airline.cabin_weight_max_kg) {
        warnings.push('exceeds_advisory_weight');
      }
      break;
    case 'by_carrier_size_only':
      break;
  }

  const maxCarrier = trip.needs_stowed_seat
    ? airline.cabin_carrier_stowed_max ?? airline.cabin_carrier_unstowed_max
    : airline.cabin_carrier_unstowed_max;

  if (!fitsCarrier(trip.carrier_dim_cm, maxCarrier)) {
    return {
      airline: airline.airline_code,
      status: 'over_carrier_size',
      details: { max_carrier: maxCarrier },
    };
  }

  return {
    airline: airline.airline_code,
    status: 'allowed',
    ...(warnings.length > 0 && {
      warnings,
      details: { advisory_kg: airline.cabin_weight_max_kg ?? undefined },
    }),
  };
}

export function eligibleAirlines(airlines: AirlinePolicy[], trip: PetTrip): AirlinePolicy[] {
  return airlines.filter((airline) => isEligible(airline, trip).status === 'allowed');
}

function fitsCarrier(actual: CarrierDim, max: CarrierDim): boolean {
  return actual.w <= max.w && actual.d <= max.d && actual.h <= max.h;
}

function isRoutingAllowed(allowed: FlightRoutingAllowed, actual: PetTrip['flight_routing']): boolean {
  if (actual === 'transfer' || actual === 'international_stopover') return false;
  if (allowed === 'direct_only') return actual === 'direct';
  if (allowed === 'direct_plus_domestic_stopover') {
    return actual === 'direct' || actual === 'domestic_stopover';
  }
  return true;
}
