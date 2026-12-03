import { StrictMode } from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from './App';
import * as api from './services/api';

vi.mock('./components/RouteMap', () => ({
  RouteMap: () => <div data-testid="mock-route-map">Interactive Map</div>,
}));

vi.mock('recharts', async () => {
  const actual = await vi.importActual<typeof import('recharts')>('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) => (
      <div style={{ width: 600, height: 300 }}>{children}</div>
    ),
  };
});

describe('Weather-Aware Truck Routing UI', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    api.resetBootstrapSessionCache();
    api.setAccessToken(null);
    window.history.pushState({}, '', '/');
    vi.spyOn(api, 'bootstrapAuthSession').mockResolvedValue(null);
    vi.spyOn(api, 'geocodeSearch').mockResolvedValue([]);
    vi.spyOn(api, 'fetchHealth').mockResolvedValue({
      status: 'ok',
      service: 'weather-aware-truck-routing',
      apis: {
        openrouteservice: {
          configured: false,
          base_url: 'https://api.heigit.org/openrouteservice',
          geocode_base_url: 'https://api.heigit.org/pelias/v1',
          status: 'missing_api_key',
          message: 'ORS_API_KEY is not set.',
        },
        open_meteo: {
          configured: true,
          base_url: 'https://api.open-meteo.com/v1/forecast',
          status: 'ready',
          message: 'Ready',
        },
      },
      demo_mode_available: true,
    });
  });

  it('validates empty origin and shows error message', async () => {
    render(<App />);
    const submitBtn = screen.getByRole('button', { name: /analyze routes/i });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/please enter an origin city or address/i)).toBeInTheDocument();
  });

  it('rejects negative truck load weight', async () => {
    render(<App />);
    fireEvent.change(screen.getByLabelText(/origin/i), { target: { value: 'Denver, CO' } });
    fireEvent.change(screen.getByLabelText(/destination/i), { target: { value: 'Cheyenne, WY' } });
    fireEvent.change(screen.getByLabelText(/truck load weight/i), { target: { value: '-100' } });
    fireEvent.click(screen.getByRole('button', { name: /analyze routes/i }));
    expect(
      await screen.findByText(/truck load weight must be a positive number/i)
    ).toBeInTheDocument();
  });

  it('renders route comparison, recommendation, slider, and guest save prompt after guest analysis', async () => {
    vi.spyOn(api, 'analyzeRoutes').mockResolvedValue({
      analysis_id: null,
      is_demo: true,
      data_source: {
        routing: 'Simulated Demo Corridors',
        weather: 'Simulated Demo Forecast',
      },
      request: {
        origin: { label: 'Denver, CO, USA', lat: 39.7392, lon: -104.9903 },
        destination: { label: 'Cheyenne, WY, USA', lat: 41.14, lon: -104.8202 },
        departure_utc: '2026-12-03T15:00:00+00:00',
        timezone: 'UTC',
        load_weight_lbs: 35000,
        checkpoint_interval_miles: 25,
      },
      notices: [],
      recommendation: {
        has_safe_route: true,
        recommended_route_id: 'route_2',
        least_risk_route_id: 'route_2',
        status: 'safe_route_found',
        headline: 'Route B Recommended',
        explanation: 'Route B is recommended because it has fewer severe-risk miles.',
        ranking: [
          {
            rank: 1,
            route_id: 'route_2',
            route_name: 'Route B',
            status: 'Recommended',
            is_recommended: true,
            is_safe: true,
            severe_risk_miles: 0,
            high_risk_miles: 10,
            no_travel_miles: 0,
            average_risk_score: 1.4,
            duration_seconds: 6000,
            reason: 'Fewest severe miles',
          },
        ],
        criteria: ['Priority 1: Fewest Severe-risk miles'],
      },
      routes: [
        {
          id: 'route_2',
          name: 'Route B',
          coordinates: [
            [39.7392, -104.9903],
            [41.14, -104.8202],
          ],
          checkpoints: [
            {
              checkpoint_number: 1,
              lat: 39.7392,
              lon: -104.9903,
              distance_miles: 0,
              segment_miles: 50,
              eta_iso: '2026-12-03T15:00:00+00:00',
              elapsed_seconds: 0,
              is_origin: true,
              is_destination: false,
              wind_speed_mph: 18,
              rain_in_hr: 0.02,
              snow_in_hr: 0,
              forecast_timestamp: '2026-12-03T15:00:00+00:00',
              weather_available: true,
              partial_weather: false,
              missing_metrics: [],
              wind_risk: 'Low',
              base_wind_risk: 'Low',
              rain_risk: 'Low',
              snow_risk: 'Low',
              combined_risk: 'Low',
              combined_risk_score: 1,
              load_override_applied: false,
              load_override_reason: null,
              forecast_timeline_48h: [
                {
                  offset_hour: 0,
                  timestamp_iso: '2026-12-03T15:00:00+00:00',
                  weather_available: true,
                  wind_speed_mph: 18,
                  rain_in_hr: 0.02,
                  snow_in_hr: 0,
                  wind_risk: 'Low',
                  rain_risk: 'Low',
                  snow_risk: 'Low',
                  combined_risk: 'Low',
                  combined_risk_score: 1,
                },
              ],
            },
          ],
          summary: {
            total_distance_miles: 105,
            duration_seconds: 6000,
            duration_minutes: 100,
            checkpoint_count: 1,
            available_weather_checkpoints: 1,
            unavailable_weather_checkpoints: 0,
            low_risk_miles: 105,
            moderate_risk_miles: 0,
            high_risk_miles: 0,
            severe_risk_miles: 0,
            no_travel_miles: 0,
            unavailable_weather_miles: 0,
            weather_coverage_miles: 105,
            weather_coverage_pct: 100,
            average_risk_score: 1.4,
            highest_observed_risk: 'Low',
            severe_checkpoints: 0,
            no_travel_checkpoints: 0,
            load_override_count: 0,
            has_no_travel: false,
            segment_attribution_method: 'Midpoint Voronoi',
          },
          rank: 1,
          is_recommended: true,
          is_safe: true,
          recommendation_status: 'Recommended',
          recommendation_reason: 'Route B is recommended because it has fewer severe-risk miles.',
        },
      ],
      slider_hours: [
        { offset_hour: 0, timestamp_iso: '2026-12-03T15:00:00+00:00' },
        { offset_hour: 1, timestamp_iso: '2026-12-03T16:00:00+00:00' },
      ],
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: /enable demo mode/i }));
    fireEvent.click(screen.getByRole('button', { name: /analyze routes/i }));

    await waitFor(() => {
      expect(screen.getByText('Route B Recommended')).toBeInTheDocument();
      expect(screen.getByText('Recommended Route')).toBeInTheDocument();
      expect(screen.getByText('+12h')).toBeInTheDocument();
      expect(screen.getByTestId('mock-route-map')).toBeInTheDocument();
    });

    // Guest clicking Save Route sees friendly sign-in prompt without losing results
    fireEvent.click(screen.getByRole('button', { name: /save route/i }));
    expect(await screen.findByText(/sign in to save routes/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /continue as guest/i }));
    expect(screen.getByText('Route B Recommended')).toBeInTheDocument();
  });

  it('redirects unauthenticated protected routes to login and validates signup/login forms', async () => {
    window.history.pushState({}, '', '/saved-routes');
    render(<App />);
    expect(await screen.findByText(/sign in to your account/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(await screen.findByText(/please enter a valid email address/i)).toBeInTheDocument();
  });

  it('displays API error state gracefully when backend fails', async () => {
    vi.spyOn(api, 'analyzeRoutes').mockRejectedValue(
      new Error('OpenRouteService API key (ORS_API_KEY) is not configured.')
    );

    render(<App />);
    fireEvent.change(screen.getByLabelText(/origin/i), { target: { value: 'Denver, CO' } });
    fireEvent.change(screen.getByLabelText(/destination/i), { target: { value: 'Cheyenne, WY' } });
    fireEvent.click(screen.getByRole('button', { name: /analyze routes/i }));

    expect(
      await screen.findByText(/ORS_API_KEY\) is not configured/i)
    ).toBeInTheDocument();
  });

  it('restores authenticated session in StrictMode with a single refresh and preserves protected route', async () => {
    window.history.pushState({}, '', '/profile');

    const bootstrapSpy = vi.spyOn(api, 'bootstrapAuthSession').mockResolvedValue({
      access: 'fresh-access-jwt',
      user: {
        id: 7,
        full_name: 'Jordan Vance',
        email: 'jordan@freight.io',
        initials: 'JV',
        preferred_load_weight: 42000,
        preferred_checkpoint_interval: 10,
        theme_preference: 'light',
        date_joined: '2026-12-03T10:00:00Z',
        created_at: '2026-12-03T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
      },
    });

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    expect(
      await screen.findByRole('heading', { name: 'Jordan Vance' })
    ).toBeInTheDocument();
    expect(screen.getByText('jordan@freight.io')).toBeInTheDocument();
    expect(window.location.pathname).toBe('/profile');
    expect(bootstrapSpy).toHaveBeenCalled();
  });

  it('single-flight bootstrapAuthSession deduplicates concurrent StrictMode calls at API layer', async () => {
    const postSpy = vi.spyOn(api.apiClient, 'post').mockResolvedValue({
      data: { access: 'deduped-jwt' },
    });
    const getSpy = vi.spyOn(api.apiClient, 'get').mockResolvedValue({
      data: {
        id: 7,
        full_name: 'Jordan Vance',
        email: 'jordan@freight.io',
        initials: 'JV',
        preferred_load_weight: 42000,
        preferred_checkpoint_interval: 10,
        theme_preference: 'light',
        date_joined: '2026-12-03T10:00:00Z',
        created_at: '2026-12-03T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
      },
    });
    vi.restoreAllMocks();
    // Re-attach spies after clearing beforeEach bootstrapAuthSession spy
    const pSpy = vi.spyOn(api.apiClient, 'post').mockResolvedValue({
      data: { access: 'deduped-jwt' },
    });
    const gSpy = vi.spyOn(api.apiClient, 'get').mockResolvedValue({
      data: {
        id: 7,
        full_name: 'Jordan Vance',
        email: 'jordan@freight.io',
        initials: 'JV',
        preferred_load_weight: 42000,
        preferred_checkpoint_interval: 10,
        theme_preference: 'light',
        date_joined: '2026-12-03T10:00:00Z',
        created_at: '2026-12-03T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
      },
    });
    void postSpy;
    void getSpy;

    const [r1, r2] = await Promise.all([api.bootstrapAuthSession(), api.bootstrapAuthSession()]);
    expect(r1?.user.email).toBe('jordan@freight.io');
    expect(r2?.user.email).toBe('jordan@freight.io');
    expect(pSpy).toHaveBeenCalledTimes(1);
    expect(gSpy).toHaveBeenCalledTimes(1);
  });

  it('waits for auth initialization before deciding protected route redirect', async () => {
    window.history.pushState({}, '', '/saved-routes');

    let resolveBootstrap!: (value: null) => void;
    vi.spyOn(api, 'bootstrapAuthSession').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveBootstrap = resolve;
        })
    );

    render(<App />);

    expect(screen.getByText(/restoring secure session/i)).toBeInTheDocument();
    expect(window.location.pathname).toBe('/saved-routes');

    resolveBootstrap(null);
    expect(await screen.findByText(/sign in to your account/i)).toBeInTheDocument();
  });

  it('keeps public dashboard accessible for guests after refresh without redirecting to signup', async () => {
    window.history.pushState({}, '', '/');
    vi.spyOn(api, 'refreshAccessToken').mockResolvedValue(null);

    render(
      <StrictMode>
        <App />
      </StrictMode>
    );

    expect(await screen.findByText(/dispatch route planner/i)).toBeInTheDocument();
    expect(window.location.pathname).toBe('/');
  });

  it('redirects /login?redirect=/saved-routes to /saved-routes upon sign-in', async () => {
    window.history.pushState({}, '', '/login?redirect=%2Fsaved-routes');
    vi.spyOn(api, 'loginUser').mockResolvedValue({
      access: 'new-jwt-access',
      user: {
        id: 7,
        full_name: 'Jordan Vance',
        email: 'jordan@freight.io',
        initials: 'JV',
        preferred_load_weight: 42000,
        preferred_checkpoint_interval: 10,
        theme_preference: 'light',
        date_joined: '2026-12-03T10:00:00Z',
        created_at: '2026-12-03T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
      },
    });
    vi.spyOn(api, 'fetchSavedRoutes').mockResolvedValue({
      count: 0,
      page: 1,
      page_size: 10,
      total_pages: 1,
      results: [],
    });

    render(<App />);

    fireEvent.change(await screen.findByPlaceholderText('dispatcher@company.com'), {
      target: { value: 'jordan@freight.io' },
    });
    fireEvent.change(screen.getByPlaceholderText('Enter your password'), {
      target: { value: 'StrongPass!2026' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('heading', { name: /saved routes/i })).toBeInTheDocument();
    expect(window.location.pathname).toBe('/saved-routes');
  });

  it('syncs header dark mode toggle with authenticated user profile preference', async () => {
    window.history.pushState({}, '', '/');
    vi.spyOn(api, 'bootstrapAuthSession').mockResolvedValue({
      access: 'valid-jwt-access',
      user: {
        id: 7,
        full_name: 'Jordan Vance',
        email: 'jordan@freight.io',
        initials: 'JV',
        preferred_load_weight: 42000,
        preferred_checkpoint_interval: 10,
        theme_preference: 'light',
        date_joined: '2026-12-03T10:00:00Z',
        created_at: '2026-12-03T10:00:00Z',
        updated_at: '2026-12-03T10:00:00Z',
      },
    });
    vi.spyOn(api, 'fetchDashboardStats').mockResolvedValue({
      total_analyses: 5,
      total_saved_routes: 2,
      live_analyses_count: 4,
      demo_analyses_count: 1,
      no_safe_route_count: 0,
      recent_corridors: [],
    });
    const updateProfileSpy = vi.spyOn(api, 'updateProfile').mockResolvedValue({
      id: 7,
      full_name: 'Jordan Vance',
      email: 'jordan@freight.io',
      initials: 'JV',
      preferred_load_weight: 42000,
      preferred_checkpoint_interval: 10,
      theme_preference: 'dark',
      date_joined: '2026-12-03T10:00:00Z',
      created_at: '2026-12-03T10:00:00Z',
      updated_at: '2026-12-03T10:00:00Z',
    });

    render(<App />);

    expect(await screen.findByText(/welcome back, jordan vance/i)).toBeInTheDocument();
    const darkButtons = screen.getAllByRole('button', { name: /switch to dark mode/i });
    fireEvent.click(darkButtons[0]);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    await waitFor(() => {
      expect(updateProfileSpy).toHaveBeenCalledWith({ theme_preference: 'dark' });
    });
  });
});
