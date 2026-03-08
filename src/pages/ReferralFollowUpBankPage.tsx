import { PhoneCall } from 'lucide-react';
import { ReferralFollowUpBank } from '@/components/dashboard/ReferralFollowUpBank';

export default function ReferralFollowUpBankPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-foreground flex items-center gap-2">
          <PhoneCall className="h-8 w-8" />
          Referral Follow Up Bank
        </h1>
        <p className="text-muted-foreground">Submit and track referral follow-up phone numbers</p>
      </div>
      <ReferralFollowUpBank />
    </div>
  );
}
