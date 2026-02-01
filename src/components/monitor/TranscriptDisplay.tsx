import { useState } from 'react';
import { FileText, Edit2, Save, X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { ScrollArea } from '@/components/ui/scroll-area';

interface TranscriptDisplayProps {
  transcript: string;
  onTranscriptChange: (transcript: string) => void;
  isEditable?: boolean;
}

export function TranscriptDisplay({ transcript, onTranscriptChange, isEditable = true }: TranscriptDisplayProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [editedText, setEditedText] = useState(transcript);

  const handleSave = () => {
    onTranscriptChange(editedText);
    setIsEditing(false);
  };

  const handleCancel = () => {
    setEditedText(transcript);
    setIsEditing(false);
  };

  if (!transcript) {
    return (
      <Card className="border-dashed">
        <CardContent className="p-6 text-center">
          <FileText className="h-10 w-10 mx-auto text-muted-foreground mb-2" />
          <p className="text-sm text-muted-foreground">
            No transcript available. Upload audio and click "Transcribe" to generate.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="text-base flex items-center gap-2">
            <FileText className="h-4 w-4" />
            Call Transcript
          </CardTitle>
          {isEditable && !isEditing && (
            <Button variant="ghost" size="sm" onClick={() => setIsEditing(true)}>
              <Edit2 className="h-4 w-4 mr-1" />
              Edit
            </Button>
          )}
          {isEditing && (
            <div className="flex gap-2">
              <Button variant="ghost" size="sm" onClick={handleCancel}>
                <X className="h-4 w-4 mr-1" />
                Cancel
              </Button>
              <Button size="sm" onClick={handleSave}>
                <Save className="h-4 w-4 mr-1" />
                Save
              </Button>
            </div>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {isEditing ? (
          <Textarea
            value={editedText}
            onChange={(e) => setEditedText(e.target.value)}
            className="min-h-[300px] font-mono text-sm"
          />
        ) : (
          <ScrollArea className="h-[300px] rounded-md border p-4">
            <pre className="text-sm whitespace-pre-wrap font-sans">{transcript}</pre>
          </ScrollArea>
        )}
      </CardContent>
    </Card>
  );
}
