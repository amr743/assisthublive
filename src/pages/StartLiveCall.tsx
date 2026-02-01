import { useState, useEffect, useCallback } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, PhoneOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CallTypeSelector, CallType } from '@/components/live-call/CallTypeSelector';
import { CustomerSearch, Customer } from '@/components/live-call/CustomerSearch';
import { CustomerProfileForm } from '@/components/live-call/CustomerProfileForm';
import { CustomerProfileCard } from '@/components/live-call/CustomerProfileCard';
import { AudioRecorder } from '@/components/live-call/AudioRecorder';
import { LiveTranscription } from '@/components/live-call/LiveTranscription';
import { CaseRemarks } from '@/components/live-call/CaseRemarks';
import { AIRemarkGenerator } from '@/components/live-call/AIRemarkGenerator';
import { SubmitTicketDialog } from '@/components/live-call/SubmitTicketDialog';
import { FollowUpScheduler } from '@/components/live-call/FollowUpScheduler';
import { useAudioRecorder } from '@/hooks/useAudioRecorder';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from '@/hooks/use-toast';

type Step = 'select-type' | 'search-customer' | 'create-customer' | 'active-call';

interface Remark {
  id: string;
  remark_text: string;
  created_at: string;
  agent_id: string;
}

export default function StartLiveCall() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [step, setStep] = useState<Step>('select-type');
  const [selectedCallType, setSelectedCallType] = useState<CallType | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [pendingStudentId, setPendingStudentId] = useState<string>('');
  const [remarks, setRemarks] = useState<Remark[]>([]);
  const [transcription, setTranscription] = useState('');
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [currentCallId, setCurrentCallId] = useState<string | null>(null);

  const {
    isRecording,
    isPaused,
    duration,
    audioBlob,
    startRecording,
    stopRecording,
    pauseRecording,
    resumeRecording,
    error: recorderError,
  } = useAudioRecorder({
    onDataAvailable: async (blob) => {
      // Transcribe audio chunks as they come
      if (blob.size > 0) {
        await transcribeChunk(blob);
      }
    },
  });

  // Handle URL params for pre-selected customer
  useEffect(() => {
    const customerId = searchParams.get('customerId');
    const callTypeParam = searchParams.get('callType');
    
    if (callTypeParam) {
      setSelectedCallType(callTypeParam as CallType);
    }
    
    if (customerId && callTypeParam) {
      // Load customer and start call
      loadCustomerAndStartCall(customerId, callTypeParam as CallType);
    } else if (customerId) {
      // Just load customer, let user select call type first
      loadCustomer(customerId);
    }
  }, []);

  const loadCustomer = async (customerId: string) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('id', customerId)
        .single();

      if (error) throw error;
      setCustomer(data as Customer);
      setStep('active-call');
    } catch (error) {
      console.error('Load customer error:', error);
    }
  };

  const loadCustomerAndStartCall = async (customerId: string, callType: CallType) => {
    try {
      const { data, error } = await supabase
        .from('customers')
        .select('*')
        .eq('id', customerId)
        .single();

      if (error) throw error;
      setCustomer(data as Customer);
      setStep('active-call');
      handleStartCall(customerId);
    } catch (error) {
      console.error('Load customer error:', error);
    }
  };

  // Load customer remarks when customer changes
  useEffect(() => {
    if (customer) {
      loadRemarks(customer.id);
    }
  }, [customer?.id]);

  const loadRemarks = async (customerId: string) => {
    try {
      const { data, error } = await supabase
        .from('customer_remarks')
        .select('*')
        .eq('customer_id', customerId)
        .order('created_at', { ascending: false });

      if (error) throw error;
      setRemarks(data as Remark[]);
    } catch (error) {
      console.error('Load remarks error:', error);
    }
  };

  const transcribeChunk = async (blob: Blob) => {
    try {
      setIsTranscribing(true);
      
      // Convert blob to base64
      const arrayBuffer = await blob.arrayBuffer();
      const base64 = btoa(String.fromCharCode(...new Uint8Array(arrayBuffer)));
      
      const { data, error } = await supabase.functions.invoke('transcribe-call', {
        body: { audio: base64 },
      });

      if (error) {
        console.error('Transcription error:', error);
        return;
      }

      if (data?.text) {
        setTranscription(prev => prev + ' ' + data.text);
      }
    } catch (error) {
      console.error('Transcribe chunk error:', error);
    } finally {
      setIsTranscribing(false);
    }
  };

  const handleCallTypeSelect = (type: CallType) => {
    setSelectedCallType(type);
    setStep('search-customer');
  };

  const handleCustomerFound = (foundCustomer: Customer) => {
    setCustomer(foundCustomer);
    setStep('active-call');
    handleStartCall(foundCustomer.id);
  };

  const handleCreateNew = (studentId: string) => {
    setPendingStudentId(studentId);
    setStep('create-customer');
  };

  const handleCustomerCreated = (newCustomer: Customer) => {
    // Redirect to customer profile page after creation
    navigate(`/customer/${newCustomer.id}?callType=${selectedCallType}`);
  };

  const handleStartCall = async (customerId: string) => {
    if (!user || !selectedCallType) return;

    try {
      const { data, error } = await supabase
        .from('calls')
        .insert({
          customer_id: customerId,
          agent_id: user.id,
          call_type: selectedCallType,
          status: 'in_progress',
        })
        .select()
        .single();

      if (error) throw error;
      setCurrentCallId(data.id);
      
      // Start recording automatically
      await startRecording();
    } catch (error) {
      console.error('Start call error:', error);
      toast({
        title: "Error",
        description: "Failed to start call session",
        variant: "destructive",
      });
    }
  };

  const handleEndCall = async () => {
    stopRecording();

    if (currentCallId) {
      try {
        // Upload audio if available
        let recordingUrl: string | null = null;
        if (audioBlob && user) {
          const fileName = `${user.id}/${currentCallId}.webm`;
          const { data: uploadData, error: uploadError } = await supabase.storage
            .from('call-recordings')
            .upload(fileName, audioBlob);

          if (uploadError) {
            console.error('Upload error:', uploadError);
          } else {
            recordingUrl = uploadData.path;
          }
        }

        // Update call record
        const { error } = await supabase
          .from('calls')
          .update({
            status: 'completed',
            ended_at: new Date().toISOString(),
            duration_seconds: duration,
            transcription: transcription || null,
            recording_url: recordingUrl,
          })
          .eq('id', currentCallId);

        if (error) throw error;

        toast({
          title: "Call Ended",
          description: "Call data has been saved successfully",
        });
      } catch (error) {
        console.error('End call error:', error);
      }
    }
  };

  const handleBack = () => {
    if (step === 'search-customer') {
      setStep('select-type');
      setSelectedCallType(null);
    } else if (step === 'create-customer') {
      setStep('search-customer');
      setPendingStudentId('');
    }
  };

  const resetCall = () => {
    setStep('select-type');
    setSelectedCallType(null);
    setCustomer(null);
    setRemarks([]);
    setTranscription('');
    setCurrentCallId(null);
  };

  return (
    <div className="space-y-6">
      {/* Step 1: Call Type Selection */}
      {step === 'select-type' && (
        <CallTypeSelector 
          onSelect={handleCallTypeSelect}
          selectedType={selectedCallType || undefined}
        />
      )}

      {/* Step 2: Customer Search */}
      {step === 'search-customer' && (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={handleBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Find Customer</h1>
              <p className="text-muted-foreground">Search for an existing customer or create a new profile</p>
            </div>
          </div>
          <CustomerSearch 
            onCustomerFound={handleCustomerFound}
            onCreateNew={handleCreateNew}
          />
        </div>
      )}

      {/* Step 3: Create Customer */}
      {step === 'create-customer' && (
        <div className="space-y-6">
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon" onClick={handleBack}>
              <ArrowLeft className="h-5 w-5" />
            </Button>
            <div>
              <h1 className="text-3xl font-bold text-foreground">Create Customer Profile</h1>
              <p className="text-muted-foreground">Enter customer information to create a new profile</p>
            </div>
          </div>
          <CustomerProfileForm 
            initialStudentId={pendingStudentId}
            onSuccess={handleCustomerCreated}
            onCancel={handleBack}
          />
        </div>
      )}

      {/* Step 4: Active Call Interface */}
      {step === 'active-call' && customer && (
        <div className="space-y-6">
          {/* Header with End Call */}
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-3xl font-bold text-foreground">Active Call</h1>
              <p className="text-muted-foreground">
                {selectedCallType?.replace(/_/g, ' ').replace(/sop /g, 'SOP: ')}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <SubmitTicketDialog customerId={customer.id} callId={currentCallId || undefined} />
              <Button 
                variant="destructive" 
                className="gap-2"
                onClick={() => {
                  handleEndCall();
                  resetCall();
                }}
              >
                <PhoneOff className="h-4 w-4" />
                End & Save
              </Button>
            </div>
          </div>

          {/* Audio Recorder */}
          <AudioRecorder
            isRecording={isRecording}
            isPaused={isPaused}
            duration={duration}
            onStart={startRecording}
            onStop={stopRecording}
            onPause={pauseRecording}
            onResume={resumeRecording}
            error={recorderError}
          />

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Column - Customer Profile */}
            <div className="space-y-6">
              <CustomerProfileCard 
                customer={customer}
                onUpdate={setCustomer}
              />
              <FollowUpScheduler customerId={customer.id} />
            </div>

            {/* Middle Column - Live Transcription */}
            <div>
              <LiveTranscription 
                isRecording={isRecording}
                transcription={transcription}
                isLoading={isTranscribing}
              />
            </div>

            {/* Right Column - Remarks & AI */}
            <div className="space-y-6">
              <CaseRemarks 
                customerId={customer.id}
                remarks={remarks}
                onRemarksChange={setRemarks}
              />
              <AIRemarkGenerator 
                transcription={transcription}
                callType={selectedCallType || ''}
                onRemarkGenerated={(remark) => {
                  // Optionally update call record with AI remark
                  if (currentCallId) {
                    supabase
                      .from('calls')
                      .update({ ai_generated_remark: remark })
                      .eq('id', currentCallId);
                  }
                }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
