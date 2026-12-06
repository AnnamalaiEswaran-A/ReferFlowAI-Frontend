import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Check, Edit3, Eye, FileText, Sparkles } from 'lucide-react';
import { api } from '@/api/client';
import { Badge, Button, Dialog, Textarea } from '@/components/ui/Primitives';
import { useToast } from '@/contexts/AppContexts';
import type { TailorResumeResponse, TemporaryResumeDto } from '@/types/api';

type DiffRow = {
  text: string;
  kind: 'same' | 'added' | 'removed';
};

function computeLineDiff(original: string, modified: string): { left: DiffRow[]; right: DiffRow[] } {
  const origLines = (original || '').replace(/\r\n/g, '\n').split('\n');
  const modLines = (modified || '').replace(/\r\n/g, '\n').split('\n');

  const origSet = new Set(origLines.map((l) => l.trim()).filter(Boolean));
  const modSet = new Set(modLines.map((l) => l.trim()).filter(Boolean));

  const left: DiffRow[] = origLines.map((line) => ({
    text: line,
    kind: line.trim() && !modSet.has(line.trim()) ? 'removed' : 'same',
  }));

  const right: DiffRow[] = modLines.map((line) => ({
    text: line,
    kind: line.trim() && !origSet.has(line.trim()) ? 'added' : 'same',
  }));

  return { left, right };
}

export function TailorResumeDiffModal({
  open,
  onClose,
  data,
  loading,
  onUseOriginal,
  onAccepted,
}: {
  open: boolean;
  onClose: () => void;
  data: TailorResumeResponse | null;
  loading: boolean;
  onUseOriginal: () => void;
  onAccepted: (tempResume: TemporaryResumeDto) => void;
}) {
  const { toast } = useToast();
  const [editedText, setEditedText] = useState('');
  const [editMode, setEditMode] = useState(false);
  const [savingTemp, setSavingTemp] = useState(false);

  useEffect(() => {
    if (data) {
      setEditedText(data.tailoredText);
      setEditMode(false);
    }
  }, [data]);

  const diff = useMemo(
    () => computeLineDiff(data?.originalText || '', editedText || ''),
    [data?.originalText, editedText]
  );

  const handleAccept = async () => {
    if (!data) return;
    setSavingTemp(true);
    try {
      const created = await api.post<TemporaryResumeDto>('/api/resumes/temporary', {
        baseResumeVersionId: data.baseResumeVersionId,
        tailoredText: editedText,
        tailoredSummary: data.tailoredSummary,
      });
      onAccepted(created);
    } catch (err: any) {
      toast({
        title: 'Could not prepare temporary resume',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setSavingTemp(false);
    }
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={data ? `JD-Tailored Temporary Resume — ${data.fileName}` : 'Tailoring Resume to Job Description...'}
      description={
        data
          ? `Tailored for ${data.jobTitle} at ${data.companyName}. Your saved original resume stays untouched; accepting sends a temporary copy named ${data.fileName}.`
          : 'Analyzing job description and preparing side-by-side comparison...'
      }
      maxWidth="max-w-6xl"
    >
      {loading || !data ? (
        <div className="py-12 text-center text-sm text-muted-foreground space-y-2">
          <Sparkles className="mx-auto h-6 w-6 animate-pulse text-primary" />
          <p>Adapting resume summary &amp; skills emphasis to match the Job Description...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Summary of JD changes + overlapping verified skills */}
          <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 space-y-2 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-semibold flex items-center gap-1.5">
                <Sparkles className="h-3.5 w-3.5 text-primary" /> What changed for {data.companyName} ({data.jobTitle})
              </span>
              <Badge className="bg-card text-[10px]">Model: {data.modelUsed}</Badge>
            </div>
            {data.changesSummary.length > 0 && (
              <ul className="list-disc pl-5 space-y-0.5 text-muted-foreground">
                {data.changesSummary.map((c, idx) => (
                  <li key={idx}>{c}</li>
                ))}
              </ul>
            )}
            {data.highlightedSkills.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-muted-foreground">Promoted JD-matching skills:</span>
                {data.highlightedSkills.map((s) => (
                  <Badge key={s} className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] dark:bg-emerald-950/60 dark:text-emerald-300">
                    {s}
                  </Badge>
                ))}
              </div>
            )}
          </div>

          {/* Left vs Right Comparison */}
          <div className="grid gap-4 lg:grid-cols-2">
            {/* LEFT: Original Resume */}
            <div className="rounded-xl border bg-muted/20 flex flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b bg-muted/50 px-3.5 py-2 text-xs">
                <span className="font-semibold flex items-center gap-1.5">
                  <FileText className="h-3.5 w-3.5 text-muted-foreground" />
                  Original Saved Resume ({data.fileName})
                </span>
                <Badge className="text-[10px] bg-card">Kept Untouched</Badge>
              </div>
              <div className="h-96 overflow-y-auto p-3.5 font-mono text-[11px] leading-relaxed space-y-0.5">
                {diff.left.map((row, idx) => (
                  <div
                    key={idx}
                    className={
                      row.kind === 'removed'
                        ? 'rounded px-1.5 py-0.5 bg-rose-50 text-rose-900 border-l-2 border-rose-400 dark:bg-rose-950/40 dark:text-rose-200'
                        : 'px-1.5 py-0.5 text-foreground/85'
                    }
                  >
                    {row.text || '\u00A0'}
                  </div>
                ))}
              </div>
            </div>

            {/* RIGHT: New JD-Tailored Temporary Resume */}
            <div className="rounded-xl border border-primary/30 bg-card flex flex-col overflow-hidden">
              <div className="flex items-center justify-between border-b bg-primary/5 px-3.5 py-2 text-xs">
                <span className="font-semibold flex items-center gap-1.5 text-primary">
                  <Sparkles className="h-3.5 w-3.5" />
                  New Temporary Resume ({data.fileName})
                </span>
                <div className="flex items-center gap-2">
                  <Badge className="bg-emerald-50 text-emerald-700 border-emerald-200 text-[10px] dark:bg-emerald-950/60 dark:text-emerald-300">
                    Temporary Copy
                  </Badge>
                  <button
                    type="button"
                    onClick={() => setEditMode((v) => !v)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-primary hover:underline"
                  >
                    {editMode ? <Eye className="h-3 w-3" /> : <Edit3 className="h-3 w-3" />}
                    {editMode ? 'Highlight Diff' : 'Edit Text'}
                  </button>
                </div>
              </div>

              {editMode ? (
                <Textarea
                  className="h-96 rounded-none border-0 font-mono text-[11px] leading-relaxed focus-visible:ring-0"
                  value={editedText}
                  onChange={(e) => setEditedText(e.target.value)}
                />
              ) : (
                <div className="h-96 overflow-y-auto p-3.5 font-mono text-[11px] leading-relaxed space-y-0.5">
                  {diff.right.map((row, idx) => (
                    <div
                      key={idx}
                      className={
                        row.kind === 'added'
                          ? 'rounded px-1.5 py-0.5 bg-emerald-50 text-emerald-900 border-l-2 border-emerald-500 font-medium dark:bg-emerald-950/40 dark:text-emerald-200'
                          : 'px-1.5 py-0.5 text-foreground'
                      }
                    >
                      {row.text || '\u00A0'}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-3">
            <span className="text-[11px] text-muted-foreground flex items-center gap-1.5">
              Original saved resume remains unchanged <ArrowRight className="h-3 w-3" /> Email attaches temporary copy as <strong>{data.fileName}</strong>
            </span>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              <Button type="button" variant="outline" onClick={onUseOriginal}>
                Keep Original Resume
              </Button>
              <Button type="button" disabled={savingTemp || !editedText.trim()} onClick={handleAccept}>
                <Check className="h-4 w-4" />
                {savingTemp ? 'Creating Temporary File...' : `Accept & Attach (${data.fileName})`}
              </Button>
            </div>
          </div>
        </div>
      )}
    </Dialog>
  );
}
