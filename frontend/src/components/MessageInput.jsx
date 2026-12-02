import { useEffect, useRef, useState } from "react";
import useKeyboardSound from "../hooks/useKeyboardSound";
import { useChatStore } from "../store/useChatStore";
import { useAuthStore } from "../store/useAuthStore";
import toast from "react-hot-toast";
import { prepareImage } from "../lib/image";
import { ImageIcon, SendIcon, XIcon, MicIcon, SquareIcon, Trash2Icon } from "lucide-react";

function MessageInput() {
  const { playRandomKeyStrokeSound } = useKeyboardSound();
  const [text, setText] = useState("");
  const [imagePreview, setImagePreview] = useState(null);
  const [audioPreview, setAudioPreview] = useState(null); // { base64, url }
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);

  const fileInputRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const streamRef = useRef(null);
  const timerRef = useRef(null);

  const {
    sendMessage,
    sendGroupMessage,
    selectedGroup,
    selectedUser,
    isSoundEnabled,
    replyingTo,
    clearReplyingTo,
    notifyTyping,
    stopTyping,
  } = useChatStore();
  const { authUser } = useAuthStore();

  // DM messages store senderId as a plain id (never populated), while group
  // messages store a populated { _id, fullName, ... } object - resolve both
  const replySenderName = (() => {
    if (!replyingTo) return "";
    if (typeof replyingTo.senderId === "object" && replyingTo.senderId !== null) {
      return replyingTo.senderId.fullName;
    }
    if (replyingTo.senderId === authUser?._id) return "You";
    return selectedUser?.fullName || "them";
  })();

  // stop any in-progress recording/timer if the user switches conversations
  useEffect(() => {
    return () => {
      clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [selectedUser, selectedGroup]);

  const handleSendMessage = (e) => {
    e.preventDefault();
    if (!text.trim() && !imagePreview && !audioPreview) return;
    if (isSoundEnabled) playRandomKeyStrokeSound();
    stopTyping();

    const send = selectedGroup ? sendGroupMessage : sendMessage;
    send({
      text: text.trim(),
      image: imagePreview,
      audio: audioPreview?.base64,
    });
    setText("");
    setImagePreview(null);
    setAudioPreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleImageChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return; // the picker was cancelled

    try {
      // resized/compressed so big phone photos don't exceed the upload limit
      setImagePreview(await prepareImage(file));
    } catch (error) {
      toast.error(error.message || "Couldn't use that image");
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const removeImage = () => {
    setImagePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const startRecording = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      toast.error("Voice messages aren't supported in this browser");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const mimeType = mediaRecorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const reader = new FileReader();
        reader.onloadend = () => setAudioPreview({ base64: reader.result, url });
        reader.readAsDataURL(blob);
        streamRef.current?.getTracks().forEach((track) => track.stop());
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = setInterval(() => setRecordSeconds((s) => s + 1), 1000);
    } catch (error) {
      console.log("Mic permission error:", error);
      toast.error("Couldn't access your microphone");
    }
  };

  const stopRecording = () => {
    mediaRecorderRef.current?.stop();
    setIsRecording(false);
    clearInterval(timerRef.current);
  };

  const removeAudioPreview = () => {
    if (audioPreview?.url) URL.revokeObjectURL(audioPreview.url);
    setAudioPreview(null);
    setRecordSeconds(0);
  };

  const formatSeconds = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

  return (
    <div className="px-4 md:px-8 pt-2 pb-4 shrink-0">
      {replyingTo && (
        <div className="max-w-3xl mx-auto mb-3 flex items-center justify-between bg-surface border-l-4 border-sage rounded-2xl px-3 py-2">
          <div className="min-w-0">
            <p className="text-sage text-xs font-medium">Replying to {replySenderName}</p>
            <p className="text-cream/60 text-xs truncate">
              {replyingTo.text || (replyingTo.image ? "📷 Photo" : replyingTo.audio ? "🎤 Voice message" : "")}
            </p>
          </div>
          <button
            onClick={clearReplyingTo}
            type="button"
            className="text-cream/60 hover:text-cream shrink-0 ml-2"
          >
            <XIcon className="w-4 h-4" />
          </button>
        </div>
      )}

      {imagePreview && (
        <div className="max-w-3xl mx-auto mb-3 flex items-center">
          <div className="relative">
            <img
              src={imagePreview}
              alt="Preview"
              className="w-20 h-20 object-cover rounded-2xl border border-cream/10"
            />
            <button
              onClick={removeImage}
              className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-surface flex items-center justify-center text-cream hover:bg-cream/10"
              type="button"
            >
              <XIcon className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {audioPreview && (
        <div className="max-w-3xl mx-auto mb-3 flex items-center gap-3 bg-surface rounded-2xl p-2">
          <audio controls src={audioPreview.url} className="h-9 flex-1" />
          <button
            onClick={removeAudioPreview}
            type="button"
            className="text-cream/60 hover:text-red-500 shrink-0"
          >
            <Trash2Icon className="w-4 h-4" />
          </button>
        </div>
      )}

      {isRecording && (
        <div className="max-w-3xl mx-auto mb-3 flex items-center gap-2 text-red-500 text-sm">
          <span className="w-2 h-2 rounded-full bg-red-500" />
          Recording {formatSeconds(recordSeconds)}
        </div>
      )}

      <form onSubmit={handleSendMessage} className="max-w-3xl mx-auto flex items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            isSoundEnabled && playRandomKeyStrokeSound();
            if (e.target.value.trim()) notifyTyping();
            else stopTyping();
          }}
          disabled={isRecording}
          className="flex-1 min-w-0 bg-surface shadow-md shadow-sage/5 rounded-full py-3.5 px-5 text-cream placeholder-cream/40 focus:outline-none focus:ring-1 focus:ring-sage disabled:opacity-50"
          placeholder={isRecording ? "Recording voice message..." : "Write a message"}
        />

        <input type="file" accept="image/*" ref={fileInputRef} onChange={handleImageChange} className="hidden" />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isRecording}
          aria-label="Attach image"
          className={`size-12 shrink-0 rounded-full bg-surface shadow-md shadow-sage/5 flex items-center justify-center hover:text-cream disabled:opacity-50 ${
            imagePreview ? "text-sage" : "text-cream/60"
          }`}
        >
          <ImageIcon className="w-5 h-5" />
        </button>

        {text.trim() || imagePreview || audioPreview ? (
          <button
            type="submit"
            disabled={isRecording}
            aria-label="Send"
            className="size-12 shrink-0 rounded-full bg-sage text-bg flex items-center justify-center hover:bg-sage/90 disabled:opacity-40"
          >
            <SendIcon className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={isRecording ? stopRecording : startRecording}
            aria-label={isRecording ? "Stop recording" : "Record voice message"}
            className={`size-12 shrink-0 rounded-full flex items-center justify-center ${
              isRecording ? "bg-red-500/10 text-red-500" : "bg-sage text-bg hover:bg-sage/90"
            }`}
          >
            {isRecording ? <SquareIcon className="w-5 h-5" /> : <MicIcon className="w-5 h-5" />}
          </button>
        )}
      </form>
    </div>
  );
}
export default MessageInput;
