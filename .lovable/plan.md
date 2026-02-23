

## Internal Chat System -- Sidebar Tab (Teams/Lark Style)

Add a full-page "Team Chat" tab accessible from the left sidebar for all users, providing real-time internal messaging between team members.

### 1. Database Tables (Migration)

**`chat_conversations`**
- `id` UUID PK
- `name` TEXT (nullable, for group chats)
- `is_group` BOOLEAN DEFAULT false
- `created_by` UUID NOT NULL
- `created_at` TIMESTAMPTZ DEFAULT now()
- `updated_at` TIMESTAMPTZ DEFAULT now()

**`chat_participants`**
- `id` UUID PK
- `conversation_id` UUID FK to chat_conversations ON DELETE CASCADE
- `user_id` UUID NOT NULL
- `joined_at` TIMESTAMPTZ DEFAULT now()
- `last_read_at` TIMESTAMPTZ DEFAULT now()
- UNIQUE(conversation_id, user_id)

**`chat_messages`**
- `id` UUID PK
- `conversation_id` UUID FK to chat_conversations ON DELETE CASCADE
- `sender_id` UUID NOT NULL
- `content` TEXT NOT NULL
- `created_at` TIMESTAMPTZ DEFAULT now()

**Security definer function:** `is_chat_participant(conv_id UUID)` -- returns true if auth.uid() is in chat_participants for that conversation. Avoids RLS recursion.

**RLS Policies:**
- Participants can view/insert messages in their conversations
- Users can create conversations and add participants
- Users can view conversations they participate in
- Users can update their own `last_read_at`

**Realtime:** Enable `chat_messages` for Supabase Realtime

**Indexes:** On `chat_messages(conversation_id, created_at)` and `chat_participants(user_id)`

### 2. Sidebar Navigation Entry

Add "Team Chat" to the sidebar under the **Tools** group, accessible to ALL roles:
- Icon: `MessageCircle` (from lucide-react)
- URL: `/team-chat`
- Slug: `team-chat`

### 3. Full-Page Chat Interface (`/team-chat`)

A full-page layout similar to Teams/Lark with a two-panel design:

**Left panel (~300px):**
- "New Chat" button at the top
- List of existing conversations sorted by most recent message
- Each item shows: participant names, last message preview, timestamp, unread badge
- Search/filter conversations

**Right panel (remaining space):**
- Chat header with participant name(s) and conversation info
- Scrollable message thread showing sender name, avatar initials, timestamp, and message content
- Messages grouped by date
- Text input at the bottom with Enter-to-send and a Send button
- Real-time updates via Supabase Realtime subscription

**New Chat flow:**
- Opens a dialog/panel to search and select users from `profiles`
- Select one user for 1-on-1, or multiple for group chat
- Creating a conversation checks if a 1-on-1 already exists to avoid duplicates

### Technical Details

**Database Migration:**
- Create 3 tables with RLS
- Create `is_chat_participant` security definer function
- Add realtime publication for `chat_messages`
- Add performance indexes

**Access Control Changes:**
- `src/lib/accessControl.ts` -- Add `'team-chat': ALL_STANDARD_ROLES` to TAB_ACCESS and ROUTE_ROLE_ACCESS

**Sidebar Changes:**
- `src/components/layout/AppSidebar.tsx` -- Add Team Chat nav item to toolsNavItems array

**Translation Changes:**
- `src/i18n/translations.ts` -- Add `nav.teamChat` entries for EN and ZH

**Routing Changes:**
- `src/App.tsx` -- Add `/team-chat` route with lazy-loaded TeamChat page

**New Files:**
- `src/pages/TeamChat.tsx` -- Main page with two-panel layout (conversation list + message view)
- `src/components/chat/ChatConversationList.tsx` -- Conversation list with unread counts and last message preview
- `src/components/chat/ChatMessageView.tsx` -- Message thread with real-time updates and send input
- `src/components/chat/NewChatDialog.tsx` -- User search dialog to start new conversations

