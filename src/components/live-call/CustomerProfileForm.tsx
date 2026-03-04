import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { Save, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { supabase } from '@/integrations/supabase/client';
import { toast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import type { Customer } from './CustomerSearch';

const customerSchema = z.object({
  student_id: z.string().min(1, 'Student ID is required'),
  name: z.string().min(1, 'Name is required'),
  age: z.coerce.number().min(1, 'Age must be at least 1').max(120, 'Age must be at most 120'),
  phone: z.string().min(10, 'Phone number must be at least 10 characters'),
  follow_up_plan: z.enum(['weekly', 'bi_weekly']).optional(),
  follow_up_day: z.string().optional(),
  follow_up_time: z.string().optional(),
  goal_type: z.enum(['work', 'learning_field', 'achievement']).optional(),
  goal_description: z.string().optional(),
  potential: z.enum(['class_consumption', 'referral', 'both']).optional(),
  behavior_remark: z.string().optional(),
});

type CustomerFormData = z.infer<typeof customerSchema>;

const daysOfWeek = [
  'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'
];

interface CustomerProfileFormProps {
  initialStudentId?: string;
  onSuccess: (customer: Customer) => void;
  onCancel: () => void;
}

export function CustomerProfileForm({ initialStudentId, onSuccess, onCancel }: CustomerProfileFormProps) {
  const { user } = useAuth();
  
  const form = useForm<CustomerFormData>({
    resolver: zodResolver(customerSchema),
    defaultValues: {
      student_id: initialStudentId || '',
      name: '',
      age: undefined,
      phone: '',
      follow_up_plan: undefined,
      follow_up_day: undefined,
      follow_up_time: '',
      goal_type: undefined,
      goal_description: '',
      potential: undefined,
      behavior_remark: '',
    },
  });

  const onSubmit = async (data: CustomerFormData) => {
    if (!user) {
      toast({
        title: "Error",
        description: "You must be logged in to create a customer profile",
        variant: "destructive",
      });
      return;
    }

    try {
      const { data: newCustomer, error } = await supabase
        .from('customers')
        .insert({
          student_id: data.student_id,
          name: data.name,
          age: data.age,
          phone: data.phone,
          follow_up_plan: data.follow_up_plan || null,
          follow_up_day: data.follow_up_day || null,
          follow_up_time: data.follow_up_time || null,
          goal_type: data.goal_type || null,
          goal_description: data.goal_description || null,
          potential: data.potential || null,
          behavior_remark: data.behavior_remark || null,
          created_by: user.id,
        } as any)
        .select()
        .single();

      if (error) throw error;

      toast({
        title: "Success",
        description: "Customer profile created successfully",
      });

      onSuccess(newCustomer as Customer);
    } catch (error: any) {
      console.error('Create customer error:', error);
      toast({
        title: "Error",
        description: error.message || "Failed to create customer profile",
        variant: "destructive",
      });
    }
  };

  return (
    <Card className="max-w-2xl mx-auto">
      <CardHeader>
        <CardTitle>Create Customer Profile</CardTitle>
        <CardDescription>
          Enter the customer's information to create a new profile
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Form {...form}>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            {/* Basic Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <FormField
                control={form.control}
                name="student_id"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Student ID *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter Student ID" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Name *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter customer name" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="age"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Age *</FormLabel>
                    <FormControl>
                      <Input 
                        type="number" 
                        placeholder="Enter age" 
                        {...field}
                        value={field.value || ''}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name="phone"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Phone Number *</FormLabel>
                    <FormControl>
                      <Input placeholder="Enter phone number" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Follow-up Plan */}
            <div className="space-y-4">
              <h3 className="font-medium text-foreground">Follow-up Plan</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <FormField
                  control={form.control}
                  name="follow_up_plan"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Frequency</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select frequency" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="weekly">Weekly</SelectItem>
                          <SelectItem value="bi_weekly">Bi-Weekly</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="follow_up_day"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Day</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select day" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {daysOfWeek.map((day) => (
                            <SelectItem key={day} value={day}>{day}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="follow_up_time"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Time</FormLabel>
                      <FormControl>
                        <Input type="time" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Goals */}
            <div className="space-y-4">
              <h3 className="font-medium text-foreground">Customer Goal</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="goal_type"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Goal Type</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select goal type" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          <SelectItem value="work">Work</SelectItem>
                          <SelectItem value="learning_field">Learning Field</SelectItem>
                          <SelectItem value="achievement">Achievement</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="goal_description"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Goal Description</FormLabel>
                      <FormControl>
                        <Input placeholder="Describe the goal" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </div>

            {/* Potential */}
            <div className="space-y-4">
              <h3 className="font-medium text-foreground">Potential</h3>
              <FormField
                control={form.control}
                name="potential"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Potential Type</FormLabel>
                    <Select onValueChange={field.onChange} defaultValue={field.value}>
                      <FormControl>
                        <SelectTrigger>
                          <SelectValue placeholder="Select potential type" />
                        </SelectTrigger>
                      </FormControl>
                      <SelectContent>
                        <SelectItem value="class_consumption">Class Consumption</SelectItem>
                        <SelectItem value="referral">Referral</SelectItem>
                        <SelectItem value="both">Both</SelectItem>
                      </SelectContent>
                    </Select>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </div>

            {/* Behavior Remark */}
            <FormField
              control={form.control}
              name="behavior_remark"
              render={({ field }) => (
                <FormItem>
                  <FormLabel>Behavior Remark</FormLabel>
                  <FormControl>
                    <Textarea 
                      placeholder="Add notes about customer behavior..."
                      className="min-h-[80px]"
                      {...field} 
                    />
                  </FormControl>
                  <FormDescription>
                    This note can be edited later from the customer profile
                  </FormDescription>
                  <FormMessage />
                </FormItem>
              )}
            />

            {/* Actions */}
            <div className="flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={onCancel}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? (
                  <Loader2 className="h-4 w-4 animate-spin mr-2" />
                ) : (
                  <Save className="h-4 w-4 mr-2" />
                )}
                Create Profile
              </Button>
            </div>
          </form>
        </Form>
      </CardContent>
    </Card>
  );
}
