import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Ticket, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { TicketScreenshotUploader } from '@/components/tickets/TicketScreenshotUploader';

const ticketSchema = z.object({
  ticket_type: z.string().min(1, 'Ticket type is required'),
  priority: z.enum(['low', 'medium', 'high', 'urgent']),
  subject: z.string().min(1, 'Subject is required'),
  description: z.string().optional(),
  screenshot_storage_path: z.string().optional(),
  screenshot_bucket: z.string().optional(),
});

type TicketFormData = z.infer<typeof ticketSchema>;

const ticketTypes = [
  'Escalation',
  'Agent Request',
  'Customer Request',
  'Department Consultation',
];

interface SubmitTicketDialogProps {
  customerId?: string;
  callId?: string;
}

export function SubmitTicketDialog({ customerId, callId }: SubmitTicketDialogProps) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);

  const form = useForm<TicketFormData>({
    resolver: zodResolver(ticketSchema),
    defaultValues: {
      ticket_type: '',
      priority: 'medium',
      subject: '',
      description: '',
      screenshot_bucket: 'ticket-screenshots',
    },
  });

  const onSubmit = async (data: TicketFormData) => {
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to submit a ticket",
        variant: "destructive",
      });
      return;
    }

    try {
      const { error } = await supabase
        .from('tickets')
        .insert({
          customer_id: customerId || null,
          call_id: callId || null,
          submitted_by: user.id,
          ticket_type: data.ticket_type,
          priority: data.priority,
          subject: data.subject,
          description: data.description || null,
          screenshot_storage_path: data.screenshot_storage_path || null,
          screenshot_bucket: data.screenshot_bucket || 'ticket-screenshots',
        } as any);

      if (error) throw error;

      toast({
        title: "Ticket Submitted",
        description: "Your ticket has been created successfully",
      });
      
      setOpen(false);
      form.reset();
    } catch (error: any) {
      console.error('Submit ticket error:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to submit ticket",
        variant: "destructive",
      });
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" className="gap-2">
          <Ticket className="h-4 w-4" />
          Submit Ticket
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-[500px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Ticket className="h-5 w-5" />
            Submit Support Ticket
          </DialogTitle>
          <DialogDescription>
            Create a new support ticket for escalation or follow-up
          </DialogDescription>
        </DialogHeader>

        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="ticket_type"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Ticket Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        {ticketTypes.map((type) => (
                          <SelectItem key={type} value={type}>{type}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="priority"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Priority</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select priority" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="low">Low</SelectItem>
                        <SelectItem value="medium">Medium</SelectItem>
                        <SelectItem value="high">High</SelectItem>
                        <SelectItem value="urgent">Urgent</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            <FormField
              control={form.control}
              name="subject"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Subject</FormLabel>
                  <FormControl>
                    <Input placeholder="Brief description of the issue" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="description"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Description</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Provide detailed information about the issue..."
                      className="min-h-[100px]"
                      {...field} 
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <FormField
              control={form.control}
              name="screenshot_storage_path"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Screenshot (Optional)</FormLabel>
                  <FormControl>
                    <TicketScreenshotUploader 
                      existingStoragePath={field.value}
                      existingBucket={form.getValues('screenshot_bucket') || 'ticket-screenshots'}
                      onUpload={(_url, storagePath, bucket) => {
                        field.onChange(storagePath || '');
                        form.setValue('screenshot_bucket', bucket || 'ticket-screenshots');
                      }}
                      onRemove={() => field.onChange('')}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

            <div className="flex justify-end gap-3 pt-4">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : null}
                Submit Ticket
              </Button>
            </div>
          </form>
        </Form>
      </DialogContent>
    </Dialog>
  );
}
