/* Vercel Web Analytics Integration
 * 
 * This file integrates Vercel Web Analytics using the @vercel/analytics package.
 * It will automatically track page views when the site is deployed to Vercel.
 * 
 * Note: Analytics only work in production (deployed to Vercel).
 * They will not track data in local development.
 */

import { inject } from '@vercel/analytics';

// Initialize Vercel Web Analytics
inject({
  mode: 'auto', // Automatically detect environment (production vs development)
  debug: false, // Set to true if you want to see debug logs in console
});

console.log('Vercel Web Analytics initialized');
