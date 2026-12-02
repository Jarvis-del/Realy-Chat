import { useEffect, useRef, useState } from "react";
import { ReplyIcon, SmilePlusIcon } from "lucide-react";
import { useAuthStore } from "../store/useAuthStore";
import { useChatStore } from "../store/useChatStore";
import ChatHeader from "./ChatHeader";
import Avatar from "./Avatar";
import NoChatHistoryPlaceholder from "./NoChatHistoryPlaceholder";
import MessageInput from "./MessageInput";
import MessagesLoadingSkeleton from "./MessagesLoadingSkeleton";

const QUICK_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🙏"];

function groupReactions(reactions = []) {
  const counts = {};
  reactions.forEach((r) => {
    counts[r.emoji] = (counts[r.emoji] || 0) + 1;
  });
  return Object.entries(counts);
}

function ChatContainer() {
  const {
    selectedUser,
    selectedGroup,
    getMessagesByUserId,
    getGroupMessages,
    messages,
    isMessagesLoading,
    subscribeToMessages,
    unsubscribeFromMessages,
    subscribeToGroupMessages,
    unsubscribeFromGroupMessages,
    setReplyingTo,
    reactToMessage,
    reactToGroupMessage,
    typing,
  } = useChatStore();
  const { authUser } = useAuthStore();
  const messageEndRef = useRef(null);
  const isGroupChat = !!selectedGroup;
  const [openEmojiFor, setOpenEmojiFor] = useState(null);

  useEffect(() => {
    if (isGroupChat) {
      getGroupMessages(selectedGroup._id);
      subscribeToGroupMessages();
      return () => unsubscribeFromGroupMessages();
    } else {
      getMessagesByUserId(selectedUser._id);
      subscribeToMessages();
      return () => unsubscribeFromMessages();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedUser?._id, selectedGroup?._id]);

  const typingMap = typing[isGroupChat ? `group:${selectedGroup._id}` : `user:${selectedUser._id}`];
  const isSomeoneTyping = !!typingMap && Object.keys(typingMap).length > 0;

  useEffect(() => {
    if (messageEndRef.current) {
      messageEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, isSomeoneTyping]);

  // for group messages senderId is a populated user object, for DMs it's just the id string
  const isMine = (msg) => (isGroupChat ? msg.senderId?._id === authUser._id : msg.senderId === authUser._id);
  const senderName = (msg) => (isGroupChat ? msg.senderId?.fullName : null);
  const senderAvatar = (msg) => (isGroupChat ? msg.senderId?.profilePic : null);

  const myReactionEmoji = (msg) => msg.reactions?.find((r) => r.userId === authUser._id)?.emoji;

  // DM messages never populate replyTo.senderId (it's a plain id), while
  // group messages do populate it as { _id, fullName } - resolve both cases
  const replyQuoteSenderName = (replyMsg) => {
    if (!replyMsg) return "";
    if (typeof replyMsg.senderId === "object" && replyMsg.senderId !== null) {
      return replyMsg.senderId.fullName;
    }
    if (replyMsg.senderId === authUser._id) return "You";
    return selectedUser?.fullName || "them";
  };

  const handleReact = (msg, emoji) => {
    if (msg.isOptimistic) return;
    if (isGroupChat) reactToGroupMessage(selectedGroup._id, msg._id, emoji);
    else reactToMessage(msg._id, emoji);
    setOpenEmojiFor(null);
  };

  return (
    <>
      <ChatHeader />
      <div className="flex-1 px-4 md:px-8 overflow-y-auto py-4">
        {messages.length > 0 && !isMessagesLoading ? (
          <div className="max-w-3xl mx-auto space-y-4">
            {messages.map((msg) => {
              const mine = isMine(msg);
              const reactionGroups = groupReactions(msg.reactions);
              const myEmoji = myReactionEmoji(msg);

              return (
                <div key={msg._id} className={`chat ${mine ? "chat-end" : "chat-start"} group`}>
                  {isGroupChat && !mine && (
                    <div className="chat-image"><Avatar src={senderAvatar(msg)} name={senderName(msg) || ""} className="size-8" /></div>
                  )}
                  <div
                    className={`chat-bubble relative ${
                      mine ? "bg-sage text-bg shadow-md shadow-sage/10" : "bg-surface text-cream shadow-sm"
                    }`}
                  >
                    {isGroupChat && !mine && (
                      <p className="text-xs font-semibold text-sage mb-1">{senderName(msg)}</p>
                    )}

                    {msg.replyTo && (
                      <div
                        className={`border-l-2 pl-2 mb-2 text-xs opacity-80 ${
                          mine ? "border-bg/50" : "border-gold"
                        }`}
                      >
                        <p className="font-medium">{replyQuoteSenderName(msg.replyTo)}</p>
                        <p className="truncate max-w-[220px]">
                          {msg.replyTo.text ||
                            (msg.replyTo.image ? "📷 Photo" : msg.replyTo.audio ? "🎤 Voice message" : "")}
                        </p>
                      </div>
                    )}

                    {msg.image && (
                      <img src={msg.image} alt="Shared" className="rounded-lg h-48 object-cover" />
                    )}
                    {msg.audio && (
                      <audio controls src={msg.audio} className="h-9 max-w-[240px] mt-1" />
                    )}
                    {msg.text && <p className="mt-2">{msg.text}</p>}
                    <p className="text-xs mt-1 opacity-75 flex items-center gap-1">
                      {new Date(msg.createdAt).toLocaleTimeString(undefined, {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  {!msg.isOptimistic && (
                    <div className="chat-footer flex items-center gap-2 mt-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        type="button"
                        title="Reply"
                        onClick={() => setReplyingTo(msg)}
                        className="text-cream/50 hover:text-cream"
                      >
                        <ReplyIcon className="w-3.5 h-3.5" />
                      </button>
                      <div className="relative">
                        <button
                          type="button"
                          title="React"
                          onClick={() => setOpenEmojiFor(openEmojiFor === msg._id ? null : msg._id)}
                          className="text-cream/50 hover:text-cream"
                        >
                          <SmilePlusIcon className="w-3.5 h-3.5" />
                        </button>
                        {openEmojiFor === msg._id && (
                          <div
                            className={`absolute z-10 top-6 ${
                              mine ? "right-0" : "left-0"
                            } bg-surface border border-cream/10 rounded-md px-2 py-1 flex gap-1`}
                          >
                            {QUICK_REACTIONS.map((emoji) => (
                              <button
                                key={emoji}
                                type="button"
                                onClick={() => handleReact(msg, emoji)}
                                className="text-base hover:opacity-70"
                              >
                                {emoji}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {reactionGroups.length > 0 && (
                    <div className={`flex gap-1 mt-1 flex-wrap ${mine ? "justify-end" : "justify-start"}`}>
                      {reactionGroups.map(([emoji, count]) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => handleReact(msg, emoji)}
                          className={`text-xs rounded px-2 py-0.5 border transition-colors ${
                            myEmoji === emoji
                              ? "bg-gold/15 border-gold text-sage"
                              : "bg-surface border-cream/15 text-cream hover:bg-cream/10"
                          }`}
                        >
                          {emoji} {count}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {isSomeoneTyping && (
              <div className={`chat chat-start`}>
                <div className="chat-bubble bg-surface text-cream/60 flex items-center gap-2">
                  {isGroupChat && (
                    <span className="text-xs">{Object.values(typingMap).join(", ")}</span>
                  )}
                  <span className="loading loading-dots loading-sm" />
                </div>
              </div>
            )}
            {/* 👇 scroll target */}
            <div ref={messageEndRef} />
          </div>
        ) : isMessagesLoading ? (
          <MessagesLoadingSkeleton />
        ) : (
          <NoChatHistoryPlaceholder name={isGroupChat ? selectedGroup.name : selectedUser.fullName} />
        )}
      </div>

      <MessageInput />
    </>
  );
}

export default ChatContainer;
