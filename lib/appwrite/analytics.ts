'use client';

import { Analytics, Client, Tracking } from 'appwrite';

const APPWRITE_ENDPOINT = 'https://sgp.cloud.appwrite.io/v1';
const APPWRITE_PROJECT_ID = '69f4c0c3002facef0299';
const ANALYTICS_PROPERTY_ID = '6b1a09910015016ca6c5';
const TRACKED_HOSTNAME = 'nexora-xi-pied.vercel.app';

export type AppwriteEventName =
  | 'signup_completed'
  | 'campaign_published'
  | 'campaign_joined'
  | 'campaign_attempt_started'
  | 'campaign_attempt_submitted'
  | 'friend_request_sent'
  | 'message_sent'
  | 'message_attachment_sent'
  | 'profile_updated'
  | 'profile_cover_uploaded'
  | 'question_bank_item_saved';

type EventProps = Record<string, string | number | boolean>;

let appwriteClient: Client | null = null;
let appwriteTracking: Tracking | null = null;
let trackingStarted = false;
let downloadTrackingStarted = false;

function isTrackedProductionHost() {
  return typeof window !== 'undefined'
    && window.location.hostname.toLowerCase() === TRACKED_HOSTNAME;
}

function getTrackingInstance() {
  if (!appwriteTracking) {
    const client = appwriteClient ??= new Client()
      .setEndpoint(APPWRITE_ENDPOINT)
      .setProject(APPWRITE_PROJECT_ID);
    appwriteTracking = new Tracking(new Analytics(client), ANALYTICS_PROPERTY_ID);
  }
  return appwriteTracking;
}

/** Start once in the browser on the registered production hostname. */
export function startAppwriteAnalytics() {
  if (!isTrackedProductionHost()) return null;

  try {
    const tracking = getTrackingInstance();
    if (!trackingStarted) {
      tracking.start();
      trackingStarted = true;
    }
    if (!downloadTrackingStarted) {
      tracking.enableAutoDownloadTracking();
      downloadTrackingStarted = true;
    }
    return tracking;
  } catch {
    // Analytics must never interrupt navigation or core Nexora features.
    return null;
  }
}

/** Send product events without PII; Appwrite's default Do Not Track behavior remains enabled. */
export function trackAppwriteEvent(name: AppwriteEventName, props: EventProps = {}) {
  const tracking = startAppwriteAnalytics();
  if (!tracking) return;

  try {
    tracking.track(name, { props });
  } catch {
    // Tracking is best-effort and must not break the action that just succeeded.
  }
}
