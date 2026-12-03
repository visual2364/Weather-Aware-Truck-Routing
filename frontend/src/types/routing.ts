export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Severe' | 'No Travel' | 'Unknown';

export interface LocationSuggestion {
  label: string;
  name?: string;
  region?: string;
  country?: string;
  lat: number;
  lon: number;
}

export interface ForecastSlot {
  offset_hour: number;
  timestamp_iso: string;
  weather_available: boolean;
  wind_speed_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  wind_risk: RiskLevel;
  rain_risk: RiskLevel;
  snow_risk: RiskLevel;
  combined_risk: RiskLevel;
  combined_risk_score: number | null;
}

export interface Checkpoint {
  checkpoint_number: number;
  lat: number;
  lon: number;
  distance_miles: number;
  segment_miles: number;
  eta_iso: string;
  elapsed_seconds: number;
  is_origin: boolean;
  is_destination: boolean;
  wind_speed_mph: number | null;
  rain_in_hr: number | null;
  snow_in_hr: number | null;
  forecast_timestamp: string | null;
  weather_available: boolean;
  partial_weather: boolean;
  missing_metrics: string[];
  wind_risk: RiskLevel;
  base_wind_risk: RiskLevel;
  rain_risk: RiskLevel;
  snow_risk: RiskLevel;
  combined_risk: RiskLevel;
  combined_risk_score: number | null;
  load_override_applied: boolean;
  load_override_reason: string | null;
  forecast_timeline_48h: ForecastSlot[];
}

export interface RouteSummary {
  total_distance_miles: number;
  duration_seconds: number;
  duration_minutes: number;
  checkpoint_count: number;
  available_weather_checkpoints: number;
  unavailable_weather_checkpoints: number;
  low_risk_miles: number;
  moderate_risk_miles: number;
  high_risk_miles: number;
  severe_risk_miles: number;
  no_travel_miles: number;
  unavailable_weather_miles: number;
  weather_coverage_miles: number;
  weather_coverage_pct: number;
  average_risk_score: number | null;
  highest_observed_risk: RiskLevel;
  severe_checkpoints: number;
  no_travel_checkpoints: number;
  load_override_count: number;
  has_no_travel: boolean;
  segment_attribution_method: string;
}

export interface RouteOption {
  id: string;
  name: string;
  coordinates: [number, number][];
  checkpoints: Checkpoint[];
  summary: RouteSummary;
  rank: number;
  is_recommended: boolean;
  is_safe: boolean;
  recommendation_status: string;
  recommendation_reason: string;
}

export interface RankingRow {
  rank: number;
  route_id: string;
  route_name: string;
  status: string;
  is_recommended: boolean;
  is_safe: boolean;
  severe_risk_miles: number;
  high_risk_miles: number;
  no_travel_miles: number;
  average_risk_score: number | null;
  duration_seconds: number;
  reason: string;
}

export interface RecommendationSummary {
  has_safe_route: boolean;
  recommended_route_id: string | null;
  least_risk_route_id: string | null;
  status: string;
  headline: string;
  explanation: string;
  ranking: RankingRow[];
  criteria: string[];
}

export interface SliderHour {
  offset_hour: number;
  timestamp_iso: string;
}

export interface AnalyzeRoutesResponse {
  analysis_id?: number | null;
  is_demo: boolean;
  data_source: {
    routing: string;
    weather: string;
  };
  request: {
    origin: LocationSuggestion;
    destination: LocationSuggestion;
    departure_utc: string;
    timezone: string;
    load_weight_lbs: number;
    checkpoint_interval_miles: number;
  };
  notices: string[];
  recommendation: RecommendationSummary;
  routes: RouteOption[];
  slider_hours: SliderHour[];
}

export interface AnalyzeRoutesPayload {
  origin: { label: string; lat?: number | null; lon?: number | null };
  destination: { label: string; lat?: number | null; lon?: number | null };
  departure_date: string;
  departure_time: string;
  timezone: string;
  load_weight_lbs: number;
  checkpoint_interval_miles: 10 | 25 | 50;
  demo_mode: boolean;
  demo_severe_scenario?: boolean;
  analysis_request_id?: string;
}

export interface HealthStatus {
  status: string;
  service: string;
  apis: {
    openrouteservice: {
      configured: boolean;
      base_url: string;
      geocode_base_url?: string;
      status: string;
      message: string;
    };
    open_meteo: {
      configured: boolean;
      base_url: string;
      status: string;
      message: string;
    };
  };
  demo_mode_available: boolean;
}

export interface UserProfile {
  id: number;
  full_name: string;
  email: string;
  initials: string;
  preferred_load_weight: number;
  preferred_checkpoint_interval: 10 | 25 | 50;
  theme_preference: 'light' | 'dark';
  date_joined: string;
  created_at: string;
  updated_at: string;
}

export interface AuthResponse {
  access: string;
  user: UserProfile;
}

export interface RouteHistorySummary {
  id: number;
  created_at: string;
  origin_label: string;
  destination_label: string;
  origin_coordinates: { lat?: number; lon?: number };
  destination_coordinates: { lat?: number; lon?: number };
  departure_iso: string;
  load_weight_lbs: number;
  checkpoint_interval_miles: 10 | 25 | 50;
  is_demo_mode: boolean;
  routes_returned: number;
  has_safe_route: boolean;
  recommended_route_id: string;
  recommended_route_name: string;
  route_distance_miles: number | null;
  estimated_duration_seconds: number | null;
  average_risk_score: number | null;
  highest_weather_risk: RiskLevel;
  severe_risk_miles: number;
  high_risk_miles: number;
  no_travel_miles: number;
  forecast_coverage_pct: number;
  data_source_routing: string;
  data_source_weather: string;
  is_saved: boolean;
}

export interface RouteHistoryDetail extends RouteHistorySummary {
  analysis_result: AnalyzeRoutesResponse;
  is_historical: boolean;
}

export interface SavedRouteSummary {
  id: number;
  title: string;
  created_at: string;
  analysis_id: number;
  analyzed_at: string;
  origin_label: string;
  destination_label: string;
  origin_coordinates: { lat?: number; lon?: number };
  destination_coordinates: { lat?: number; lon?: number };
  departure_iso: string;
  load_weight_lbs: number;
  checkpoint_interval_miles: 10 | 25 | 50;
  is_demo_mode: boolean;
  has_safe_route: boolean;
  recommended_route_name: string;
  route_distance_miles: number | null;
  estimated_duration_seconds: number | null;
  average_risk_score: number | null;
  highest_weather_risk: RiskLevel;
  severe_risk_miles: number;
  high_risk_miles: number;
  no_travel_miles: number;
  forecast_coverage_pct: number;
  data_source_routing: string;
  data_source_weather: string;
}

export interface SavedRouteDetail extends SavedRouteSummary {
  analysis_result: AnalyzeRoutesResponse;
  is_historical: boolean;
}

export interface PaginatedResponse<T> {
  count: number;
  page: number;
  page_size: number;
  total_pages: number;
  results: T[];
}

export interface DashboardStats {
  total_analyses: number;
  total_saved_routes: number;
  live_analyses_count: number;
  demo_analyses_count: number;
  no_safe_route_count: number;
  recent_corridors: Array<{
    id: number;
    origin_label: string;
    destination_label: string;
    origin_coordinates: { lat?: number; lon?: number };
    destination_coordinates: { lat?: number; lon?: number };
    load_weight_lbs: number;
    checkpoint_interval_miles: 10 | 25 | 50;
    recommended_route_name: string;
    has_safe_route: boolean;
    highest_weather_risk: RiskLevel;
    is_demo_mode: boolean;
    created_at: string;
  }>;
}
