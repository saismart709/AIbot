import { useState, useRef, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "@/components/ui/use-toast";
import { useAuth } from "@/hooks/useAuth";
import { supabase } from "@/integrations/supabase/client";
import ChatMessage from "@/components/ChatMessage";
import ChatInput from "@/components/ChatInput";
import ChatSidebar from "@/components/ChatSidebar";
import { MessageSquare, Sparkles, Loader2, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Attachment = {
  type: 'image' | 'file';
  name: string;
  url: string;
  mimeType: string;
};

type Message = {
  id?: string;
  role: "user" | "assistant";
  content: string;
  attachments?: Attachment[];
};

type Conversation = {
  id: string;
  title: string;
  created_at: string;
};

const Index = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const { user, loading, signOut } = useAuth();
  
  const [displayName, setDisplayName] = useState<string | null>(null);

  // Fetch display name from profile
  useEffect(() => {
    const fetchDisplayName = async () => {
      if (!user) return;
      const { data } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('user_id', user.id)
        .single();
      setDisplayName(data?.display_name || null);
    };
    fetchDisplayName();
  }, [user]);

  // Get user's display name or extract from email
  const getUserName = () => {
    if (displayName) return displayName;
    if (!user?.email) return 'there';
    const namePart = user.email.split('@')[0];
    return namePart
      .replace(/[0-9]/g, '')
      .split(/[._-]/)
      .map(part => part.charAt(0).toUpperCase() + part.slice(1).toLowerCase())
      .filter(part => part.length > 0)
      .join(' ') || 'there';
  };
  
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [currentConversationId, setCurrentConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [loadingConversations, setLoadingConversations] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, streamingMessage]);

  // Redirect to auth if not logged in
  useEffect(() => {
    if (!loading && !user) {
      navigate('/auth');
    }
  }, [user, loading, navigate]);

  // Load conversations
  useEffect(() => {
    if (user) {
      loadConversations();
    }
  }, [user]);

  // Load messages when conversation changes
  useEffect(() => {
    if (currentConversationId) {
      loadMessages(currentConversationId);
    } else {
      setMessages([]);
    }
  }, [currentConversationId]);

  const loadConversations = async () => {
    setLoadingConversations(true);
    const { data, error } = await supabase
      .from('conversations')
      .select('id, title, created_at')
      .order('updated_at', { ascending: false });

    if (error) {
      console.error('Error loading conversations:', error);
    } else {
      setConversations(data || []);
      if (data && data.length > 0 && !currentConversationId) {
        setCurrentConversationId(data[0].id);
      }
    }
    setLoadingConversations(false);
  };

  const loadMessages = async (conversationId: string) => {
    const { data, error } = await supabase
      .from('messages')
      .select('id, role, content')
      .eq('conversation_id', conversationId)
      .order('created_at', { ascending: true });

    if (error) {
      console.error('Error loading messages:', error);
    } else {
      setMessages((data as Message[]) || []);
    }
  };

  const createConversation = async (title: string) => {
    const { data, error } = await supabase
      .from('conversations')
      .insert({ user_id: user!.id, title })
      .select()
      .single();

    if (error) {
      console.error('Error creating conversation:', error);
      return null;
    }
    return data;
  };

  const saveMessage = async (conversationId: string, role: string, content: string) => {
    const { error } = await supabase
      .from('messages')
      .insert({ conversation_id: conversationId, role, content });

    if (error) {
      console.error('Error saving message:', error);
    }
  };

  const updateConversationTitle = async (conversationId: string, title: string) => {
    await supabase
      .from('conversations')
      .update({ title, updated_at: new Date().toISOString() })
      .eq('id', conversationId);
  };

  const handleNewConversation = () => {
    setCurrentConversationId(null);
    setMessages([]);
  };

  const handleDeleteConversation = async (id: string) => {
    const { error } = await supabase
      .from('conversations')
      .delete()
      .eq('id', id);

    if (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete conversation',
        variant: 'destructive',
      });
    } else {
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (currentConversationId === id) {
        setCurrentConversationId(null);
        setMessages([]);
      }
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = reject;
    });
  };

  // Check if prompt is requesting image generation
  const isImageGenerationRequest = (text: string) => {
    const lowerText = text.toLowerCase();
    const imageKeywords = [
      'generate image', 'create image', 'make image', 'draw', 'generate a picture',
      'create a picture', 'make a picture', 'generate an image', 'create an image',
      'make an image', 'image of', 'picture of', 'generate art', 'create art',
      'visualize', 'illustrate', 'render image', 'paint', 'sketch'
    ];
    return imageKeywords.some(keyword => lowerText.includes(keyword));
  };

  const handleSendMessage = async (content: string, files?: File[]) => {
    let conversationId = currentConversationId;

    // Create new conversation if needed
    if (!conversationId) {
      const title = content.slice(0, 50) + (content.length > 50 ? '...' : '');
      const newConversation = await createConversation(title);
      if (!newConversation) {
        toast({
          title: 'Error',
          description: 'Failed to create conversation',
          variant: 'destructive',
        });
        return;
      }
      conversationId = newConversation.id;
      setCurrentConversationId(conversationId);
      setConversations((prev) => [newConversation, ...prev]);
    }

    // Process attachments
    const attachments: Attachment[] = [];
    const imageDataUrls: { type: 'image_url'; image_url: { url: string } }[] = [];
    
    if (files && files.length > 0) {
      for (const file of files) {
        const dataUrl = await fileToBase64(file);
        const isImage = file.type.startsWith('image/');
        
        attachments.push({
          type: isImage ? 'image' : 'file',
          name: file.name,
          url: dataUrl,
          mimeType: file.type,
        });

        if (isImage) {
          imageDataUrls.push({
            type: 'image_url',
            image_url: { url: dataUrl }
          });
        }
      }
    }

    const userMessage: Message = { role: "user", content, attachments: attachments.length > 0 ? attachments : undefined };
    setMessages((prev) => [...prev, userMessage]);
    setIsLoading(true);
    setStreamingMessage("");

    // Save user message
    await saveMessage(conversationId, 'user', content);

    try {
      // Check if this is an image generation request
      if (isImageGenerationRequest(content)) {
        setStreamingMessage("🎨 Generating image...");
        
        const response = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-image`,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
            },
            body: JSON.stringify({ prompt: content }),
          }
        );

        if (!response.ok) {
          if (response.status === 429) {
            toast({
              title: "Rate Limit Exceeded",
              description: "Please try again in a moment.",
              variant: "destructive",
            });
          } else if (response.status === 402) {
            toast({
              title: "Payment Required",
              description: "Please add credits to continue.",
              variant: "destructive",
            });
          } else {
            throw new Error("Failed to generate image");
          }
          setIsLoading(false);
          setStreamingMessage("");
          return;
        }

        const data = await response.json();
        const generatedImages: Attachment[] = (data.images || []).map((url: string, idx: number) => ({
          type: 'image' as const,
          name: `generated-image-${idx + 1}.png`,
          url: url,
          mimeType: 'image/png',
        }));

        const assistantMessage: Message = {
          role: "assistant",
          content: data.text || "Here's the generated image:",
          attachments: generatedImages.length > 0 ? generatedImages : undefined,
        };

        setMessages((prev) => [...prev, assistantMessage]);
        setStreamingMessage("");
        
        // Save assistant message
        await saveMessage(conversationId!, 'assistant', assistantMessage.content);
        await updateConversationTitle(conversationId!, conversations.find(c => c.id === conversationId)?.title || 'Chat');
        
        setIsLoading(false);
        return;
      }

      // Regular chat flow
      // Build message content for API - include images for vision
      const apiMessages = [...messages, userMessage].map(msg => {
        if (msg.attachments && msg.attachments.some(a => a.type === 'image')) {
          const contentParts: any[] = [{ type: 'text', text: msg.content || 'Analyze this image' }];
          msg.attachments.filter(a => a.type === 'image').forEach(att => {
            contentParts.push({
              type: 'image_url',
              image_url: { url: att.url }
            });
          });
          return { role: msg.role, content: contentParts };
        }
        return { role: msg.role, content: msg.content };
      });

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/chat`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY}`,
          },
          body: JSON.stringify({ messages: apiMessages }),
        }
      );

      if (!response.ok || !response.body) {
        if (response.status === 429) {
          toast({
            title: "Rate Limit Exceeded",
            description: "Please try again in a moment.",
            variant: "destructive",
          });
        } else if (response.status === 402) {
          toast({
            title: "Payment Required",
            description: "Please add credits to continue.",
            variant: "destructive",
          });
        } else {
          throw new Error("Failed to get response");
        }
        setIsLoading(false);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let textBuffer = "";
      let currentContent = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        textBuffer += decoder.decode(value, { stream: true });

        let newlineIndex: number;
        while ((newlineIndex = textBuffer.indexOf("\n")) !== -1) {
          let line = textBuffer.slice(0, newlineIndex);
          textBuffer = textBuffer.slice(newlineIndex + 1);

          if (line.endsWith("\r")) line = line.slice(0, -1);
          if (line.startsWith(":") || line.trim() === "") continue;
          if (!line.startsWith("data: ")) continue;

          const jsonStr = line.slice(6).trim();
          if (jsonStr === "[DONE]") {
            setMessages((prev) => [
              ...prev,
              { role: "assistant", content: currentContent },
            ]);
            setStreamingMessage("");
            
            // Save assistant message
            await saveMessage(conversationId!, 'assistant', currentContent);
            
            // Update conversation timestamp
            await updateConversationTitle(conversationId!, conversations.find(c => c.id === conversationId)?.title || 'Chat');
            
            break;
          }

          try {
            const parsed = JSON.parse(jsonStr);
            const content = parsed.choices?.[0]?.delta?.content;
            if (content) {
              currentContent += content;
              setStreamingMessage(currentContent);
            }
          } catch {
            textBuffer = line + "\n" + textBuffer;
            break;
          }
        }
      }
    } catch (error) {
      console.error("Error sending message:", error);
      toast({
        title: "Error",
        description: "Failed to send message. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  if (loading || loadingConversations) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/20 flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }



  return (
    <div className="min-h-screen bg-gradient-to-br from-background via-background to-secondary/20 flex">
      {/* Sidebar Overlay */}
      {sidebarOpen && (
        <div 
          className="fixed inset-0 bg-black/50 z-40 transition-opacity"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sliding Sidebar */}
      <div className={cn(
        "fixed left-0 top-0 h-full z-50 transform transition-transform duration-300 ease-in-out",
        sidebarOpen ? "translate-x-0" : "-translate-x-full"
      )}>
        <ChatSidebar
          conversations={conversations}
          currentConversationId={currentConversationId}
          onSelectConversation={(id) => {
            setCurrentConversationId(id);
            setSidebarOpen(false);
          }}
          onNewConversation={() => {
            handleNewConversation();
            setSidebarOpen(false);
          }}
          onDeleteConversation={handleDeleteConversation}
          onSignOut={handleSignOut}
          userEmail={user?.email}
        />
      </div>

      {/* Main Chat Area */}
      <div className="flex-1 flex flex-col h-screen">
        {/* Header */}
        <div className="flex items-center gap-3 py-6 px-4 border-b border-border/50">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setSidebarOpen(true)}
            className="flex-shrink-0"
          >
            <Menu className="h-5 w-5" />
          </Button>
          <div className="flex-1 flex items-center justify-center gap-3">
            <div className="relative">
              <MessageSquare className="h-8 w-8 text-primary" />
              <Sparkles className="h-4 w-4 text-accent absolute -top-1 -right-1" />
            </div>
            <h1 className="text-3xl font-bold bg-gradient-to-r from-primary to-accent bg-clip-text text-transparent">
              Chatbot
            </h1>
          </div>
          <div className="w-10" />
        </div>

        {/* Chat Messages */}
        <div className="flex-1 overflow-y-auto py-6 px-4">
          <div className="max-w-4xl mx-auto space-y-4">
            {messages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center px-4 py-20">
                <div className="bg-gradient-to-br from-primary/10 to-accent/10 rounded-full p-6 mb-4">
                  <MessageSquare className="h-12 w-12 text-primary" />
                </div>
                <h2 className="text-2xl font-semibold mb-2">
                  Hello, {getUserName()}! How can I help you today?
                </h2>
                <p className="text-muted-foreground max-w-md">
                  Ask me anything, and I'll do my best to provide helpful and accurate information.
                </p>
              </div>
            )}

            {messages.map((message, index) => (
              <ChatMessage
                key={message.id || index}
                message={message.content}
                isUser={message.role === "user"}
                attachments={message.attachments}
              />
            ))}

            {streamingMessage && (
              <ChatMessage
                message={streamingMessage}
                isUser={false}
                isStreaming={true}
              />
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className="py-4 px-4 border-t border-border/50">
          <div className="max-w-4xl mx-auto">
            <ChatInput onSend={handleSendMessage} disabled={isLoading} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default Index;
