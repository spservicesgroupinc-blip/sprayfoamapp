
// Web App URL from Google Apps Script Deployment (deprecated)
export const GOOGLE_SCRIPT_URL: string ='https://script.google.com/macros/s/AKfycbz9x1x_Zzt50XQxm4aQvZKmROgzHM7Sa8eJKPUmkY9tc5XzYH8yGoQb6kWxNJ6kj5Hs/exec';

// API Provider Configuration
// Now using Supabase + Node.js backend with multi-tenant support
export const API_CONFIG = {
    PROVIDER: 'SUPABASE' as 'GAS' | 'NEON' | 'SUPABASE',
    SUPABASE_URL: import.meta.env.VITE_SUPABASE_URL || 'https://xuyakdjqudkvypyblfta.supabase.co',
    BACKEND_URL: import.meta.env.VITE_BACKEND_URL || 'http://localhost:3000/api',
};
