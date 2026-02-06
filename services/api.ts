
import { API_CONFIG } from '../constants';
import { UserSession } from '../types';

interface ApiResponse {
  status: 'success' | 'error';
  data?: any;
  error?: string;
}

/**
 * Helper to get stored auth token
 */
export const getAuthToken = (): string | null => {
  return localStorage.getItem('auth_token');
};

/**
 * Helper to store auth token
 */
export const setAuthToken = (token: string): void => {
  localStorage.setItem('auth_token', token);
};

/**
 * Helper to clear auth token (logout)
 */
export const clearAuthToken = (): void => {
  localStorage.removeItem('auth_token');
};

/**
 * Helper for making fetch requests to new Supabase backend
 * Includes retry logic for cold starts
 */
const apiRequest = async (
  endpoint: string,
  method: 'GET' | 'POST' | 'PUT' | 'DELETE' = 'POST',
  payload?: any,
  retries = 2
): Promise<ApiResponse> => {
    const url = `${API_CONFIG.BACKEND_URL}${endpoint}`;
    const token = getAuthToken();

    try {
        const response = await fetch(url, {
            method,
            mode: 'cors',
            headers: {
                'Content-Type': 'application/json',
                ...(token && { 'Authorization': `Bearer ${token}` }),
            },
            body: payload ? JSON.stringify(payload) : undefined,
        });

        if (response.status === 401) {
            // Unauthorized - clear token and redirect to login
            clearAuthToken();
            window.location.href = '/login';
            return { status: 'error', error: 'Unauthorized' };
        }

        if (!response.ok) {
            const error = await response.json().catch(() => ({ error: 'Unknown error' }));
            throw new Error(error.error || `HTTP Error: ${response.status}`);
        }

        const result: ApiResponse = await response.json();
        return result;
    } catch (error: any) {
        if (retries > 0 && response?.status === 503) {
            console.warn(`API Request Failed (${method} ${endpoint}), retrying... (${retries} left)`);
            await new Promise(res => setTimeout(res, 1000)); // Wait 1s before retry
            return apiRequest(endpoint, method, payload, retries - 1);
        }
        console.error("API Request Failed:", error);
        return { status: 'error', error: error.message || "Network request failed" };
    }
};

/**
 * Authenticates user against backend
 */
export const loginUser = async (email: string, password: string): Promise<UserSession | null> => {
    const result = await apiRequest('/auth/login', 'POST', { email, password });
    if (result.status === 'success' && result.data?.token) {
        setAuthToken(result.data.token);
        return {
            companyId: result.data.user.companyId,
            email: result.data.user.email,
            companyName: result.data.user.companyName,
            token: result.data.token,
        };
    }
    throw new Error(result.error || "Login failed");
};

/**
 * Creates a new company account
 */
export const signupUser = async (email: string, password: string, companyName: string): Promise<UserSession | null> => {
    const result = await apiRequest('/auth/signup', 'POST', { email, password, companyName });
    if (result.status === 'success' && result.data?.token) {
        setAuthToken(result.data.token);
        return {
            companyId: result.data.company.id,
            email: result.data.company.email,
            companyName: result.data.company.companyName,
            token: result.data.token,
        };
    }
    throw new Error(result.error || "Signup failed");
};

/**
 * Authenticates crew member using PIN
 */
export const loginCrew = async (username: string, pin: string): Promise<UserSession | null> => {
    // TODO: Implement crew login with PIN
    throw new Error("Crew login not yet implemented");
};

// Deprecated - kept for backwards compatibility
export const syncDown = async (): Promise<null> => {
    console.warn("syncDown is deprecated - use individual endpoints instead");
    return null;
};

export const syncUp = async (): Promise<boolean> => {
    console.warn("syncUp is deprecated - use individual endpoints instead");
    return false;
};

export const markJobPaid = async (): Promise<{success: boolean}> => {
    console.warn("markJobPaid is deprecated");
    return { success: false };
};

export const createWorkOrderSheet = async (): Promise<string | null> => {
    console.warn("createWorkOrderSheet is deprecated");
    return null;
};

export const logCrewTime = async (): Promise<boolean> => {
    console.warn("logCrewTime is deprecated");
    return false;
};

export const completeJob = async (): Promise<boolean> => {
    console.warn("completeJob is deprecated");
    return false;
};

export const deleteEstimate = async (): Promise<boolean> => {
    console.warn("deleteEstimate is deprecated");
    return false;
};

export const savePdfToDrive = async (): Promise<string | null> => {
    console.warn("savePdfToDrive is deprecated");
    return null;
};

export const submitTrial = async (name: string, email: string, phone: string): Promise<boolean> => {
    // TODO: Implement trial submission
    console.warn("submitTrial not yet implemented");
    return false;
};
