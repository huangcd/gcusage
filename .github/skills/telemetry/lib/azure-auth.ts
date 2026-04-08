/**
 * Azure Authentication utilities
 * Uses az cli for cross-platform compatibility
 */

import { $ } from "bun";

const ADO_RESOURCE_ID = "499b84ac-1321-427f-aa17-267ca6975798";

let cachedToken: { token: string; expiresAt: number } | null = null;

/**
 * Get Azure access token for ADO REST API
 * Caches token until 5 minutes before expiry
 */
export async function getAzureToken(): Promise<string> {
  // Check cache
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt > now + 5 * 60 * 1000) {
    return cachedToken.token;
  }

  try {
    const result = await $`az account get-access-token --resource ${ADO_RESOURCE_ID} -o json`.json();
    
    cachedToken = {
      token: result.accessToken,
      expiresAt: new Date(result.expiresOn).getTime(),
    };
    
    return cachedToken.token;
  } catch (error) {
    throw new Error(`Failed to get Azure token. Run 'az login' first. ${error}`);
  }
}

/**
 * Get headers for ADO REST API calls
 */
export async function getAdoHeaders(contentType = "application/json"): Promise<Record<string, string>> {
  const token = await getAzureToken();
  return {
    Authorization: `Bearer ${token}`,
    "Content-Type": contentType,
  };
}

/**
 * Get headers for JSON Patch operations
 */
export async function getAdoPatchHeaders(): Promise<Record<string, string>> {
  return getAdoHeaders("application/json-patch+json");
}
