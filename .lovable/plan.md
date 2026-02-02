

# Knowledge Base Dataverse Import Feature

## Overview
Create a bulk import feature that allows admins and trainers to import knowledge articles from CSV files into the Knowledge Base.

## Expected CSV Format
The import will expect a CSV file with the following columns:

| Column | Required | Description |
|--------|----------|-------------|
| title | Yes | Article title |
| content | Yes | Article content (supports multi-line) |
| category | Yes | One of: service-calls, sales, technical, customer-management, policies |
| tags | No | Comma-separated tags (e.g., "scheduling,booking,class") |
| is_published | No | true/false (defaults to false) |

## Implementation Steps

### Step 1: Install CSV Parsing Library
Add `papaparse` for reliable CSV parsing with support for:
- Quoted fields
- Multi-line content
- Header detection

### Step 2: Create Import Modal Component
Create `src/components/knowledge-base/DataverseImportModal.tsx`:
- File upload dropzone with drag & drop support
- CSV file validation
- Preview table showing parsed data
- Column mapping validation
- Import progress indicator
- Success/error summary

### Step 3: Update Knowledge Base Page
- Add "Import from CSV" button next to "New Article" (visible only to admins/trainers)
- Integrate the import modal
- Refresh article list after successful import

## User Experience Flow

```text
1. User clicks "Import CSV" button
   ↓
2. Modal opens with file upload area
   ↓
3. User uploads/drops CSV file
   ↓
4. System parses and validates CSV
   ↓
5. Preview shows parsed articles with validation status
   ↓
6. User clicks "Import Articles"
   ↓
7. System bulk inserts articles with auto-generated KB numbers
   ↓
8. Success summary shows imported count
```

## Features
- **Drag & Drop Upload**: Easy file selection
- **Data Preview**: See all articles before importing
- **Validation**: Check required fields and category values
- **Auto Article Numbers**: Generate sequential KB-xxx numbers
- **Batch Import**: Insert all valid articles at once
- **Error Handling**: Show which rows failed validation
- **Template Download**: Provide sample CSV template

---

## Technical Details

### New Dependencies
- `papaparse`: CSV parsing library

### New Files
1. `src/components/knowledge-base/DataverseImportModal.tsx` - Main import modal component

### Modified Files
1. `src/pages/KnowledgeBase.tsx` - Add import button and integrate modal

### CSV Parsing Logic
```typescript
// Parse CSV with Papa Parse
Papa.parse(file, {
  header: true,
  skipEmptyLines: true,
  complete: (results) => {
    // Validate and transform data
    const articles = results.data.map(row => ({
      title: row.title,
      content: row.content,
      category: row.category,
      tags: row.tags?.split(',').map(t => t.trim()),
      is_published: row.is_published === 'true'
    }));
  }
});
```

### Database Insert
```typescript
// Bulk insert with auto-generated article numbers
const { error } = await supabase
  .from('knowledge_articles')
  .insert(validatedArticles);
```

### Validation Rules
- Title: Required, max 200 characters
- Content: Required
- Category: Must be one of the 5 valid categories
- Tags: Optional, parsed as comma-separated values
- is_published: Optional boolean, defaults to false

