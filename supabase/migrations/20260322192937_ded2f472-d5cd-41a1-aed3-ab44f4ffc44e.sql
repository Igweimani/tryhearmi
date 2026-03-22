
-- Add host_user_id column to sessions table for shared sessions
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS host_user_id UUID;
ALTER TABLE public.sessions ADD COLUMN IF NOT EXISTS share_mode BOOLEAN NOT NULL DEFAULT false;

-- Create session_captions table for shared session realtime broadcasting
CREATE TABLE IF NOT EXISTS public.session_captions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES public.sessions(id) ON DELETE CASCADE,
  caption_text TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on session_captions
ALTER TABLE public.session_captions ENABLE ROW LEVEL SECURITY;

-- Host can insert captions (must own the session)
CREATE POLICY "Host can insert captions"
  ON public.session_captions FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.sessions
      WHERE sessions.id = session_captions.session_id
        AND sessions.user_id = auth.uid()
    )
  );

-- Anyone can read captions for an active session (public participant view)
CREATE POLICY "Anyone can read session captions"
  ON public.session_captions FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM public.sessions
      WHERE sessions.id = session_captions.session_id
        AND sessions.status = 'active'
    )
  );

-- Enable realtime for session_captions
ALTER PUBLICATION supabase_realtime ADD TABLE public.session_captions;

-- Also allow public SELECT on sessions for participant join check (status only)
CREATE POLICY "Anyone can read session status"
  ON public.sessions FOR SELECT
  USING (true);
