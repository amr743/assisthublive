import { Phone, FileText, Users, Wrench, CalendarCheck, UserPlus, AlertTriangle, Clock } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { cn } from '@/lib/utils';

export type CallType = 
  | 'service_class_consumption'
  | 'service_referral'
  | 'service_technical'
  | 'service_followup'
  | 'sop_first_call'
  | 'sop_warning_absence'
  | 'sop_warning_class_interruption'
  | 'sop_monthly_12plus'
  | 'sop_monthly_8_11'
  | 'sop_monthly_1_7';

interface CallTypeOption {
  value: CallType;
  label: string;
  description: string;
  icon: React.ReactNode;
}

const serviceCallTypes: CallTypeOption[] = [
  {
    value: 'service_class_consumption',
    label: 'Class Consumption',
    description: 'Track class usage and attendance',
    icon: <FileText className="h-6 w-6" />,
  },
  {
    value: 'service_referral',
    label: 'Referral',
    description: 'Process customer referrals',
    icon: <Users className="h-6 w-6" />,
  },
  {
    value: 'service_technical',
    label: 'Technical Issue',
    description: 'Resolve technical problems',
    icon: <Wrench className="h-6 w-6" />,
  },
  {
    value: 'service_followup',
    label: 'Follow-up',
    description: 'Scheduled follow-up call',
    icon: <CalendarCheck className="h-6 w-6" />,
  },
];

const sopTypes: CallTypeOption[] = [
  {
    value: 'sop_first_call',
    label: 'First Call',
    description: 'New customer onboarding',
    icon: <UserPlus className="h-6 w-6" />,
  },
  {
    value: 'sop_warning_absence',
    label: 'Service Warning - Absence',
    description: 'Address customer absence',
    icon: <AlertTriangle className="h-6 w-6" />,
  },
  {
    value: 'sop_warning_class_interruption',
    label: 'Service Warning - Class Interruption',
    description: 'Handle class interruptions',
    icon: <AlertTriangle className="h-6 w-6" />,
  },
  {
    value: 'sop_monthly_12plus',
    label: 'Monthly Service 12+',
    description: 'Customers with 12+ months',
    icon: <Clock className="h-6 w-6" />,
  },
  {
    value: 'sop_monthly_8_11',
    label: 'Monthly Service 8-11',
    description: 'Customers with 8-11 months',
    icon: <Clock className="h-6 w-6" />,
  },
  {
    value: 'sop_monthly_1_7',
    label: 'Monthly Service 1-7',
    description: 'Customers with 1-7 months',
    icon: <Clock className="h-6 w-6" />,
  },
];

interface CallTypeSelectorProps {
  onSelect: (type: CallType) => void;
  selectedType?: CallType;
}

export function CallTypeSelector({ onSelect, selectedType }: CallTypeSelectorProps) {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-foreground">Start Live Call</h1>
        <p className="text-muted-foreground mt-1">Select the type of call you are handling</p>
      </div>

      {/* Service Calls */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <Phone className="h-5 w-5 text-primary" />
          Service Calls
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {serviceCallTypes.map((type) => (
            <Card
              key={type.value}
              className={cn(
                "cursor-pointer transition-all hover:border-primary hover:shadow-md",
                selectedType === type.value && "border-primary bg-primary/5 ring-2 ring-primary"
              )}
              onClick={() => onSelect(type.value)}
            >
              <CardHeader className="pb-2">
                <div className={cn(
                  "h-12 w-12 rounded-lg flex items-center justify-center mb-2",
                  selectedType === type.value ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                )}>
                  {type.icon}
                </div>
                <CardTitle className="text-lg">{type.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{type.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      {/* SOPs */}
      <div className="space-y-4">
        <h2 className="text-xl font-semibold text-foreground flex items-center gap-2">
          <FileText className="h-5 w-5 text-primary" />
          Standard Operating Procedures (SOPs)
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {sopTypes.map((type) => (
            <Card
              key={type.value}
              className={cn(
                "cursor-pointer transition-all hover:border-primary hover:shadow-md",
                selectedType === type.value && "border-primary bg-primary/5 ring-2 ring-primary"
              )}
              onClick={() => onSelect(type.value)}
            >
              <CardHeader className="pb-2">
                <div className={cn(
                  "h-12 w-12 rounded-lg flex items-center justify-center mb-2",
                  selectedType === type.value ? "bg-primary text-primary-foreground" : "bg-primary/10 text-primary"
                )}>
                  {type.icon}
                </div>
                <CardTitle className="text-lg">{type.label}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription>{type.description}</CardDescription>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}
