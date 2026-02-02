import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version',
}

interface GraphRequest {
  endpoint: string
  method?: string
  body?: Record<string, unknown>
  accessToken: string
}

const GRAPH_BASE_URL = 'https://graph.microsoft.com/v1.0'

async function callGraphAPI({ endpoint, method = 'GET', body, accessToken }: GraphRequest) {
  const url = `${GRAPH_BASE_URL}${endpoint}`
  
  const options: RequestInit = {
    method,
    headers: {
      'Authorization': `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
  }
  
  if (body && (method === 'POST' || method === 'PATCH' || method === 'PUT')) {
    options.body = JSON.stringify(body)
  }
  
  console.log(`[Microsoft Graph Proxy] Calling ${method} ${endpoint}`)
  
  const response = await fetch(url, options)
  
  if (!response.ok) {
    const errorText = await response.text()
    console.error(`[Microsoft Graph Proxy] Error: ${response.status} - ${errorText}`)
    throw new Error(`Graph API error: ${response.status} - ${errorText}`)
  }
  
  // Handle 204 No Content
  if (response.status === 204) {
    return { success: true }
  }
  
  return await response.json()
}

Deno.serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Authenticate the request
    const authHeader = req.headers.get('Authorization')
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Missing auth token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    )

    const token = authHeader.replace('Bearer ', '')
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token)
    
    if (claimsError || !claimsData?.claims) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized - Invalid token' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    const userId = claimsData.claims.sub
    console.log(`[Microsoft Graph Proxy] Request from user: ${userId}`)

    // Parse the request body
    const requestBody = await req.json()
    const { action, accessToken, params } = requestBody

    if (!accessToken) {
      return new Response(
        JSON.stringify({ error: 'Missing Microsoft access token' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      )
    }

    let result: unknown

    switch (action) {
      // ===== OUTLOOK ENDPOINTS =====
      case 'getMessages': {
        const folder = params?.folder || 'inbox'
        const top = params?.top || 50
        const skip = params?.skip || 0
        const search = params?.search
        
        let endpoint = `/me/mailFolders/${folder}/messages?$top=${top}&$skip=${skip}&$orderby=receivedDateTime desc&$select=id,subject,bodyPreview,from,receivedDateTime,isRead,hasAttachments,importance`
        
        if (search) {
          endpoint += `&$search="${encodeURIComponent(search)}"`
        }
        
        result = await callGraphAPI({ endpoint, accessToken })
        break
      }
      
      case 'getMessage': {
        const messageId = params?.messageId
        if (!messageId) {
          throw new Error('messageId is required')
        }
        result = await callGraphAPI({
          endpoint: `/me/messages/${messageId}?$select=id,subject,body,from,toRecipients,ccRecipients,receivedDateTime,isRead,hasAttachments,importance,attachments`,
          accessToken
        })
        break
      }
      
      case 'sendMessage': {
        const { to, cc, subject, body, importance } = params || {}
        if (!to || !subject || !body) {
          throw new Error('to, subject, and body are required')
        }
        
        const toRecipients = (Array.isArray(to) ? to : [to]).map((email: string) => ({
          emailAddress: { address: email }
        }))
        
        const ccRecipients = cc ? (Array.isArray(cc) ? cc : [cc]).map((email: string) => ({
          emailAddress: { address: email }
        })) : []
        
        result = await callGraphAPI({
          endpoint: '/me/sendMail',
          method: 'POST',
          body: {
            message: {
              subject,
              body: { contentType: 'HTML', content: body },
              toRecipients,
              ccRecipients,
              importance: importance || 'normal'
            }
          },
          accessToken
        })
        break
      }
      
      case 'markAsRead': {
        const messageId = params?.messageId
        const isRead = params?.isRead ?? true
        if (!messageId) {
          throw new Error('messageId is required')
        }
        result = await callGraphAPI({
          endpoint: `/me/messages/${messageId}`,
          method: 'PATCH',
          body: { isRead },
          accessToken
        })
        break
      }
      
      case 'deleteMessage': {
        const messageId = params?.messageId
        if (!messageId) {
          throw new Error('messageId is required')
        }
        result = await callGraphAPI({
          endpoint: `/me/messages/${messageId}`,
          method: 'DELETE',
          accessToken
        })
        break
      }
      
      case 'getMailFolders': {
        result = await callGraphAPI({
          endpoint: '/me/mailFolders?$select=id,displayName,unreadItemCount,totalItemCount',
          accessToken
        })
        break
      }
      
      // ===== TEAMS ENDPOINTS =====
      case 'getChats': {
        result = await callGraphAPI({
          endpoint: '/me/chats?$expand=members&$top=50',
          accessToken
        })
        break
      }
      
      case 'getChatMessages': {
        const chatId = params?.chatId
        const top = params?.top || 50
        if (!chatId) {
          throw new Error('chatId is required')
        }
        result = await callGraphAPI({
          endpoint: `/me/chats/${chatId}/messages?$top=${top}`,
          accessToken
        })
        break
      }
      
      case 'sendChatMessage': {
        const chatId = params?.chatId
        const content = params?.content
        if (!chatId || !content) {
          throw new Error('chatId and content are required')
        }
        result = await callGraphAPI({
          endpoint: `/me/chats/${chatId}/messages`,
          method: 'POST',
          body: {
            body: { content }
          },
          accessToken
        })
        break
      }
      
      case 'getPresence': {
        result = await callGraphAPI({
          endpoint: '/me/presence',
          accessToken
        })
        break
      }
      
      case 'getTeamPresences': {
        const userIds = params?.userIds
        if (!userIds || !Array.isArray(userIds)) {
          throw new Error('userIds array is required')
        }
        result = await callGraphAPI({
          endpoint: '/communications/getPresencesByUserId',
          method: 'POST',
          body: { ids: userIds },
          accessToken
        })
        break
      }
      
      case 'getUser': {
        result = await callGraphAPI({
          endpoint: '/me?$select=id,displayName,mail,userPrincipalName,jobTitle,department',
          accessToken
        })
        break
      }
      
      case 'searchUsers': {
        const query = params?.query
        if (!query) {
          throw new Error('query is required')
        }
        result = await callGraphAPI({
          endpoint: `/users?$filter=startswith(displayName,'${encodeURIComponent(query)}') or startswith(mail,'${encodeURIComponent(query)}')&$top=10&$select=id,displayName,mail`,
          accessToken
        })
        break
      }
      
      default:
        throw new Error(`Unknown action: ${action}`)
    }

    console.log(`[Microsoft Graph Proxy] Action ${action} completed successfully`)

    return new Response(
      JSON.stringify(result),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )

  } catch (error: unknown) {
    console.error('[Microsoft Graph Proxy] Error:', error)
    const errorMessage = error instanceof Error ? error.message : 'Internal server error'
    return new Response(
      JSON.stringify({ error: errorMessage }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})
