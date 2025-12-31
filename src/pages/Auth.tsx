import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { MessageSquare, Sparkles, Mail, Lock, Loader2 } from 'lucide-react';
import { z } from 'zod';

const authSchema = z.object({
  email: z.string().email('Please enter a valid email'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const Auth = () => {
  const navigate = useNavigate();
  const { user, signIn, signUp, loading } = useAuth();
  const { toast } = useToast();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({});

  useEffect(() => {
    if (user) {
      navigate('/');
    }
  }, [user, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});

    const result = authSchema.safeParse({ email, password });
    if (!result.success) {
      const fieldErrors: { email?: string; password?: string } = {};
      result.error.errors.forEach((err) => {
        if (err.path[0] === 'email') fieldErrors.email = err.message;
        if (err.path[0] === 'password') fieldErrors.password = err.message;
      });
      setErrors(fieldErrors);
      return;
    }

    setIsSubmitting(true);

    try {
      if (isLogin) {
        const { error } = await signIn(email, password);
        if (error) {
          toast({
            title: 'Login failed',
            description: error.message === 'Invalid login credentials' 
              ? 'Invalid email or password' 
              : error.message,
            variant: 'destructive',
          });
        }
      } else {
        const { error } = await signUp(email, password);
        if (error) {
          toast({
            title: 'Sign up failed',
            description: error.message.includes('already registered')
              ? 'This email is already registered'
              : error.message,
            variant: 'destructive',
          });
        } else {
          toast({
            title: 'Account created!',
            description: 'You can now start chatting.',
          });
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="dark min-h-screen bg-[hsl(220,20%,8%)] flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="dark min-h-screen bg-[hsl(220,20%,8%)] relative overflow-hidden flex items-center justify-center p-4">
      {/* Animated background elements */}
      <div className="absolute inset-0 overflow-hidden">
        <div className="absolute -top-1/2 -left-1/2 w-full h-full bg-gradient-to-br from-primary/20 via-transparent to-transparent rounded-full blur-3xl animate-pulse" style={{ animationDuration: '4s' }} />
        <div className="absolute -bottom-1/2 -right-1/2 w-full h-full bg-gradient-to-tl from-accent/15 via-transparent to-transparent rounded-full blur-3xl animate-pulse" style={{ animationDuration: '5s', animationDelay: '1s' }} />
        <div className="absolute top-1/4 right-1/4 w-64 h-64 bg-primary/10 rounded-full blur-2xl animate-pulse" style={{ animationDuration: '6s', animationDelay: '2s' }} />
      </div>

      <div className="w-full max-w-md relative z-10">
        {/* Header */}
        <div 
          className="flex items-center justify-center gap-3 mb-8 animate-[fadeIn_0.6s_ease-out]"
          style={{ animation: 'fadeIn 0.6s ease-out forwards' }}
        >
          <div className="relative group">
            <MessageSquare className="h-10 w-10 text-primary transition-transform duration-300 group-hover:scale-110" />
            <Sparkles className="h-5 w-5 text-accent absolute -top-1 -right-1 animate-pulse" />
          </div>
          <h1 className="text-4xl font-bold bg-gradient-to-r from-primary via-accent to-primary bg-[length:200%_auto] bg-clip-text text-transparent animate-[shimmer_3s_linear_infinite]">
            AI Chatbot
          </h1>
        </div>

        {/* Form Card */}
        <div 
          className="bg-[hsl(220,20%,12%)]/80 backdrop-blur-xl border border-[hsl(220,20%,20%)] rounded-2xl p-8 shadow-2xl shadow-primary/5 transition-all duration-500 hover:shadow-primary/10 hover:border-primary/30"
          style={{ animation: 'slideUp 0.5s ease-out forwards' }}
        >
          <h2 className="text-2xl font-semibold text-center mb-6 text-[hsl(210,40%,98%)]">
            {isLogin ? 'Welcome back' : 'Create account'}
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-2" style={{ animation: 'fadeIn 0.5s ease-out 0.1s forwards', opacity: 0 }}>
              <Label htmlFor="email" className="text-[hsl(215,20%,65%)]">Email</Label>
              <div className="relative group">
                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[hsl(215,20%,45%)] transition-colors group-focus-within:text-primary" />
                <Input
                  id="email"
                  type="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="pl-10 bg-[hsl(220,20%,10%)] border-[hsl(220,20%,20%)] text-[hsl(210,40%,98%)] placeholder:text-[hsl(215,20%,40%)] focus:border-primary/50 focus:ring-primary/20 transition-all duration-300"
                />
              </div>
              {errors.email && <p className="text-sm text-destructive animate-[shake_0.3s_ease-in-out]">{errors.email}</p>}
            </div>

            <div className="space-y-2" style={{ animation: 'fadeIn 0.5s ease-out 0.2s forwards', opacity: 0 }}>
              <Label htmlFor="password" className="text-[hsl(215,20%,65%)]">Password</Label>
              <div className="relative group">
                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-[hsl(215,20%,45%)] transition-colors group-focus-within:text-primary" />
                <Input
                  id="password"
                  type="password"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pl-10 bg-[hsl(220,20%,10%)] border-[hsl(220,20%,20%)] text-[hsl(210,40%,98%)] placeholder:text-[hsl(215,20%,40%)] focus:border-primary/50 focus:ring-primary/20 transition-all duration-300"
                />
              </div>
              {errors.password && <p className="text-sm text-destructive animate-[shake_0.3s_ease-in-out]">{errors.password}</p>}
            </div>

            <div style={{ animation: 'fadeIn 0.5s ease-out 0.3s forwards', opacity: 0 }}>
              <Button 
                type="submit" 
                className="w-full bg-gradient-to-r from-primary to-accent hover:opacity-90 transition-all duration-300 hover:shadow-lg hover:shadow-primary/25 hover:scale-[1.02] active:scale-[0.98]" 
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <Loader2 className="h-5 w-5 animate-spin" />
                ) : isLogin ? (
                  'Sign in'
                ) : (
                  'Create account'
                )}
              </Button>
            </div>
          </form>

          <div className="mt-6 text-center" style={{ animation: 'fadeIn 0.5s ease-out 0.4s forwards', opacity: 0 }}>
            <button
              type="button"
              onClick={() => setIsLogin(!isLogin)}
              className="text-sm text-[hsl(215,20%,55%)] hover:text-primary transition-colors duration-300"
            >
              {isLogin ? "Don't have an account? Sign up" : 'Already have an account? Sign in'}
            </button>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          from { background-position: 200% center; }
          to { background-position: -200% center; }
        }
        @keyframes shake {
          0%, 100% { transform: translateX(0); }
          25% { transform: translateX(-5px); }
          75% { transform: translateX(5px); }
        }
      `}</style>
    </div>
  );
};

export default Auth;
