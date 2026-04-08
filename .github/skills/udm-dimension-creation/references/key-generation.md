# Key Generation

Generate dimension keys using MurmurHash3 algorithm. There are multiple ways to compute keys:

## Option 1: MCP Tool (Recommended)

Use the `mcp_alwayson-mcp_get_dimension_long_key` tool directly:

```
Tool: mcp_alwayson-mcp_get_dimension_long_key
Parameters:
  values: ["Voice", "Text", "AllUp", "Unknown"]
  multiColumn: false
```

This returns a table with all keys and TSV format for easy copy-paste to CSV.

**Advantages**:
- No build dependency - works standalone
- Fast and reliable
- Outputs in multiple formats (table + TSV)

## Option 2: Using DimensionUtils from @labs/alwayson

```powershell
# Navigate to NitroUMDP directory first
cd sources/dev/NitroUMDP

# Generate key for a single value
npx tsx -e "import { DimensionUtils } from '@labs/alwayson'; console.log(DimensionUtils.getDimensionLongKey('TypeA'));"

# Generate keys for multiple values
npx tsx -e "import { DimensionUtils } from '@labs/alwayson'; ['TypeA', 'TypeB', 'Unknown'].forEach(v => console.log(v + ': ' + DimensionUtils.getDimensionLongKey(v)));"
```

**⚠️ KNOWN ISSUES**:
- Requires NitroUMDP to be built (`yarn package`)
- May fail if module resolution has issues
- Use single-line commands only (multi-line may hang in PowerShell)

## Option 3: Manual Hash Calculation

The algorithm is MurmurHash3 x64 128-bit, taking first 64 bits as signed long:

```typescript
import MurmurHash3 from "murmurhash3js";

function getDimensionLongKey(input: string): bigint {
    if (!input || input.trim() === "" || input.trim().toLowerCase() === "unknown") {
        return -1n;
    }
    const normalized = input.trim().toLowerCase();
    const hashHex = MurmurHash3.x64.hash128(normalized, 0);
    const first64BitHex = hashHex.substring(0, 16);
    // Convert to signed 64-bit
    const value = BigInt(`0x${first64BitHex}`);
    if (value > BigInt("0x7FFFFFFFFFFFFFFF")) {
        return value - BigInt("0x10000000000000000");
    }
    return value;
}
```

## Key Generation Rules

1. **Input Source**: The key is generated from the **normalized/display value**, NOT the join key column
2. **Unknown Values**: `Unknown`, `null`, empty, or whitespace → `-1`
3. **Hash Algorithm**: MurmurHash3 x64 128-bit, taking first 64 bits as signed long
4. **Case Normalization**: Input is trimmed and lowercased before hashing

## Example Transformations

| Normalized Value | Generated Key |
|-----------------|---------------|
| `AllUp` | `-5636343888969758749` |
| `Voice` | `-1801143491277196891` |
| `Text` | `-4438406837234769288` |
| `TypeA` | `6658015559718414060` |
| `TypeB` | `-7284413824398372189` |
| `Unknown` | `-1` |
| `""` (empty) | `-1` |
| `null` | `-1` |

## API Reference

```typescript
import { DimensionUtils } from "@labs/alwayson";

// Generate key for a single value
DimensionUtils.getDimensionLongKey("Voice");  // Returns: -1801143491277196891n

// Generate key for multiple values (hash of concatenated string)
DimensionUtils.computeHashForStringArray("App1", "Feature1");  // For multi-column joins
```

See `sources/dev/AlwaysOn/infra/src/PipelineBuilders/Common/DimensionUtils.ts` for full implementation.
