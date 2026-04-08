"""
DORA ClickHouse Validation - Hybrid Mode Implementation

This module demonstrates the hybrid approach:
1. Use Playwright ONCE to authenticate and extract credentials
2. Use standard HTTP requests for all subsequent queries (much faster)

Required Headers:
- Cookie: session=... (HttpOnly, extracted via Playwright)
- X-CSRFToken: ... (from HTML <input name="csrf_token">)
- Content-Type: application/json
- Referer: https://dora-dashboards.core.microsoft.com/dora/sqllab/
"""

import requests
from dataclasses import dataclass
from typing import Optional, Any
import json


@dataclass
class DORACredentials:
    """Credentials extracted from DORA SQL Lab via Playwright."""
    session_cookie: str
    csrf_token: str
    
    def to_headers(self) -> dict:
        """Convert credentials to request headers."""
        return {
            'Cookie': f'session={self.session_cookie}',
            'X-CSRFToken': self.csrf_token,
            'Content-Type': 'application/json',
            'Referer': 'https://dora-dashboards.core.microsoft.com/dora/sqllab/'
        }


class DORAClient:
    """HTTP client for DORA SQL Lab queries using extracted credentials."""
    
    BASE_URL = 'https://dora-dashboards.core.microsoft.com'
    EXECUTE_ENDPOINT = '/api/v1/sqllab/execute/'
    
    # Known database IDs
    CLICKHOUSE_WW = 209
    
    def __init__(self, credentials: DORACredentials):
        self.credentials = credentials
        self.headers = credentials.to_headers()
    
    def execute_query(
        self,
        sql: str,
        database_id: int = CLICKHOUSE_WW,
        query_limit: int = 1000
    ) -> dict[str, Any]:
        """
        Execute a SQL query against DORA ClickHouse.
        
        Args:
            sql: The SQL query to execute
            database_id: Database ID (default: 209 for ClickHouse WW)
            query_limit: Maximum rows to return (default: 1000)
            
        Returns:
            dict with 'data' (list of rows) and 'columns' (list of column names)
            
        Raises:
            DORAError: If the query fails
        """
        payload = {
            'client_id': 'hybrid_client',
            'database_id': database_id,
            'sql': sql,
            'json': True,
            'runAsync': False,
            'queryLimit': query_limit,
            'sql_editor_id': '4164',  # Use existing editor ID
            'tab': 'Hybrid Query',
            'tmp_table_name': '',
            'select_as_cta': False,
            'ctas_method': 'TABLE',
            'expand_data': True
        }
        
        response = requests.post(
            f'{self.BASE_URL}{self.EXECUTE_ENDPOINT}',
            json=payload,
            headers=self.headers
        )
        
        if response.status_code != 200:
            raise DORAError(f"Query failed: {response.status_code} - {response.text[:500]}")
        
        result = response.json()
        return {
            'data': result.get('data', []),
            'columns': result.get('columns', []),
            'query_id': result.get('query', {}).get('queryId')
        }


class DORAError(Exception):
    """Error during DORA query execution."""
    pass


# Playwright credential extraction function (for reference)
PLAYWRIGHT_EXTRACTION_CODE = '''
async (page) => {
    // Navigate to SQL Lab if not already there
    if (!page.url().includes('/sqllab/')) {
        await page.goto('https://dora-dashboards.core.microsoft.com/dora/sqllab/');
        await page.waitForLoadState('networkidle');
    }
    
    // Extract credentials
    const cookies = await page.context().cookies();
    const sessionCookie = cookies.find(c => c.name === 'session');
    const csrfToken = await page.locator('input[name="csrf_token"]').getAttribute('value');
    
    return {
        session_cookie: sessionCookie.value,
        csrf_token: csrfToken
    };
}
'''


# Example usage
if __name__ == '__main__':
    # These credentials would normally be extracted via Playwright
    # This is just for demonstration
    credentials = DORACredentials(
        session_cookie='YOUR_SESSION_COOKIE_HERE',
        csrf_token='YOUR_CSRF_TOKEN_HERE'
    )
    
    client = DORAClient(credentials)
    
    # Example query
    result = client.execute_query('SELECT 1 as test')
    print(f"Result: {result['data']}")
