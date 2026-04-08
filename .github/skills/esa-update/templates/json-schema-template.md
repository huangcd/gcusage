## Schema Template

Create a new file: `Ms.{Namespace}.{SchemaName}.v1.json`

```json
{
    "version": "1.0.0",
    "schemas": [
        {
            "name": "{SchemaName}",
            "namespaceRef": {
                "path": "../Namespaces/{Namespace}.json",
                "namespace": "{FullNamespace}"
            },
            "description": "{Schema description}",
            "dataClassification": "SystemMetadata",
            "instanceName": "{InstanceName}",
            "contractPart": "B",
            "version": "1.0.0",
            "fields": [
                {
                    "name": "{FieldName}",
                    "description": "{Field description}",
                    "required": true,
                    "type": "String"
                },
                {
                    "name": "{FieldWithConstraints}",
                    "description": "{Field description}",
                    "required": true,
                    "type": "String",
                    "constraints": {
                        "oneOf": ["{Value1}", "{Value2}", "{Value3}"]
                    }
                },
                {
                    "name": "{OptionalField}",
                    "description": "{Field description}",
                    "required": false,
                    "type": "Bool"
                },
                {
                    "name": "{FieldWithEnumRef}",
                    "description": "{Field description}",
                    "typeRef": {
                        "path": "../Enums/{EnumFileName}.v1.json",
                        "enum": "{EnumName}",
                        "version": "1.0.0"
                    },
                    "required": true
                }
            ]
        }
    ]
}
```

## Field Types

| Type | Description | Example Value |
|------|-------------|---------------|
| `String` | Text values | `"hello"` |
| `Int32` | 32-bit integers | `42` |
| `Int64` | 64-bit integers | `9223372036854775807` |
| `Bool` | True/false | `true` |
| `Double` | Decimal numbers | `3.14` |
| `DateTime` | ISO 8601 datetime | `"2026-01-15T00:00:00Z"` |

## Common Constraint Patterns

```json
// String with allowed values
"constraints": {
    "oneOf": ["Value1", "Value2", "Value3"]
}

// GUID format
"constraints": {
    "isGuidString": "D"
}

// Numeric range
"constraints": {
    "minimum": 0,
    "maximum": 100
}
```
