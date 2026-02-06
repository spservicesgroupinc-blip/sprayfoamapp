import axios, { AxiosInstance } from 'axios';
import { env } from './env.js';
import logger from './logger.js';

class SupabaseClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: env.SUPABASE_API_BASE,
      headers: {
        Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
        'Content-Type': 'application/json',
      },
    });

    // Add request logging
    this.client.interceptors.request.use((config) => {
      logger.debug(`API Request: ${config.method?.toUpperCase()} ${config.url}`);
      return config;
    });

    // Add response logging
    this.client.interceptors.response.use(
      (response) => {
        logger.debug(`API Response: ${response.status} ${response.config.url}`);
        return response;
      },
      (error) => {
        logger.error({
          message: 'API Error',
          url: error.config?.url,
          status: error.response?.status,
          data: error.response?.data,
        });
        return Promise.reject(error);
      }
    );
  }

  async call(functionName: string, payload: any) {
    try {
      const response = await this.client.post(`/${functionName}`, payload);
      return response.data;
    } catch (error: any) {
      logger.error(`Failed to call ${functionName}:`, error.message);
      throw error;
    }
  }
}

export const supabaseClient = new SupabaseClient();
