<h2>Dimension: {DimensionName}</h2>
<h3>ACTION REQUIRED: PM Review of CSV Mapping</h3>
<p>The attached CSV contains <b>placeholder mappings</b> generated from values found in source code.</p>
<p><b>Before proceeding:</b></p>
<ol>
  <li>Verify all source values are correct</li>
  <li>Add any missing values not discovered in code</li>
  <li>Update this work item status to "Ready for Development"</li>
</ol>
<h3>Source</h3>
<ul>
  <li><b>External Field</b>: {RawExternalField}</li>
  <li><b>External Dataset</b>: {ExternalSourceDataset}</li>
  <li><b>ESA</b>: <a href="{EsaAdoUrl}">{EsaFileName}</a></li>
  <li><b>Metric Name(s)</b>: {MetricName1, MetricName2}</li>
</ul>
<h3>Propagation Scope</h3>
<ul>
  <li><b>Entry Point</b>: {EntryPoint_Ext} (where raw field first appears)</li>
  <li><b>Target</b>: {TargetOutcome} (furthest downstream asset)</li>
</ul>
<h3>Business Rationale</h3>
<p>{Why this metric is valuable for reporting}</p>

### Draft CSV Template (with Raw{DimensionName} column)

```csv
Raw{DimensionName},{DimensionName},{DimensionName}Key
RawValue1,Value1,<MurmurHash3Key>
RawValue2,Value2,<MurmurHash3Key>
Unknown,Unknown,-1
```

### Draft CSV Template (without Raw{DimensionName} column)

```csv
{DimensionName},{DimensionName}Key
Value1,<MurmurHash3Key>
Value2,<MurmurHash3Key>
Unknown,-1
```

### Attaching CSV to Work Item

After creating the work item, upload the draft CSV (`POST _apis/wit/attachments`, then `PATCH _apis/wit/workitems/<id>` to add an `AttachedFile` relation).