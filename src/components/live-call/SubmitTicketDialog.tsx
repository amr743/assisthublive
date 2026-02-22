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
import { createTicketFormSchema, ticketTypeLabels } from '@/lib/ticketForm';

const ticketSchema = createTicketFormSchema(true);

type TicketFormData = z.infer<typeof ticketSchema>;

const ticketTypes = Object.entries(ticketTypeLabels);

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
      ticket_type: 'escalation',
      priority: 'medium',
      subject: '',
      description: '',
      screenshot_url: undefined,
      customer_id: customerId || null,
      customer_reference: '',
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
      let resolvedCustomerId = customerId || data.customer_id || null;

      if (!resolvedCustomerId && data.customer_reference) {
        const { data: customer, error: customerError } = await supabase
          .from('customers')
          .select('id')
          .eq('student_id', data.customer_reference)
          .maybeSingle();

        if (customerError) throw customerError;
        if (!customer) throw new Error('Customer reference was not found');
        resolvedCustomerId = customer.id;
      }

      const { error } = await supabase.from('tickets').insert({
        customer_id: resolvedCustomerId,
        call_id: callId || null,
        submitted_by: user.id,
        ticket_type: data.ticket_type,
        priority: data.priority,
        subject: data.subject,
        description: data.description,
        screenshot_url: data.screenshot_url || null,
      });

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
                        {ticketTypes.map(([value, label]) => (
                          <SelectItem key={value} value={value}>{label}</SelectItem>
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
              name="customer_reference"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Customer Reference (Student ID)</FormLabel>
                  <FormControl>
                    <Input placeholder="Required if no customer is linked" {...field} />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />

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
              name="screenshot_url"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Screenshot (Optional)</FormLabel>
                  <FormControl>
                    <TicketScreenshotUploader 
                      onUpload={(url) => field.onChange(url)}
                      existingUrl={field.value}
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
