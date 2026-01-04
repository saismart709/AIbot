import { cn } from "@/lib/utils";
import { File, Image } from "lucide-react";

type Attachment = {
  type: 'image' | 'file';
  name: string;
  url: string;
  mimeType: string;
};

interface ChatMessageProps {
  message: string;
  isUser: boolean;
  isStreaming?: boolean;
  attachments?: Attachment[];
}

const ChatMessage = ({ message, isUser, isStreaming, attachments }: ChatMessageProps) => {
  return (
    <div
      className={cn(
        "flex w-full mb-4 animate-in fade-in-0 slide-in-from-bottom-2 duration-300",
        isUser ? "justify-end" : "justify-start"
      )}
    >
      <div
        className={cn(
          "max-w-[80%] rounded-2xl px-4 py-3 shadow-sm",
          isUser
            ? "bg-chat-user-bg text-chat-user-fg ml-auto"
            : "bg-chat-ai-bg text-chat-ai-fg border border-border"
        )}
      >
        {/* Attachments */}
        {attachments && attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2">
            {attachments.map((attachment, index) => (
              <div key={index}>
                {attachment.type === 'image' ? (
                  <div className="relative rounded-lg overflow-hidden border border-border/50">
                    <img 
                      src={attachment.url} 
                      alt={attachment.name}
                      className="max-w-[200px] max-h-[200px] object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2 px-3 py-2 bg-secondary/50 rounded-lg border border-border/50">
                    <File className="h-4 w-4 text-muted-foreground" />
                    <span className="text-sm text-muted-foreground truncate max-w-[150px]">
                      {attachment.name}
                    </span>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
        
        {/* Message Text */}
        {message && (
          <p className="whitespace-pre-wrap break-words leading-relaxed">
            {message}
            {isStreaming && (
              <span className="inline-block w-1 h-4 ml-1 bg-current animate-pulse" />
            )}
          </p>
        )}
      </div>
    </div>
  );
};

export default ChatMessage;