import { Link } from "wouter";
import { Button } from "@/components/ui/button";
import { ChevronRight, MapPin, Trophy, Zap } from "lucide-react";
import heroImage from "@assets/generated_images/runner_action_hero_image.png";

export default function Onboarding() {
  return (
    <div className="min-h-screen relative overflow-hidden">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${heroImage})` }}
      />
      
      <div className="absolute inset-0 bg-gradient-to-t from-background via-background/80 to-transparent" />
      
      <div className="relative z-10 min-h-screen flex flex-col justify-end px-6 pb-12 pt-20">
        <div className="mb-8">
          <h1 className="text-5xl font-bold tracking-tight text-white mb-2">
            INTVL
          </h1>
          <p className="text-lg text-white/90 font-medium">
            Conquer your city, one run at a time
          </p>
        </div>

        <div className="space-y-4 mb-10">
          <div className="flex items-center gap-4 text-white/80">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm">Track your runs with GPS and claim territory</p>
          </div>
          <div className="flex items-center gap-4 text-white/80">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <Zap className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm">Capture tiles and expand your domain</p>
          </div>
          <div className="flex items-center gap-4 text-white/80">
            <div className="w-10 h-10 rounded-full bg-primary/20 flex items-center justify-center">
              <Trophy className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm">Compete on leaderboards and win challenges</p>
          </div>
        </div>

        <div className="space-y-4">
          <Link href="/signup">
            <Button
              size="lg"
              className="w-full h-14 text-base font-semibold rounded-full shadow-lg"
              style={{ boxShadow: "var(--neon-glow)" }}
              data-testid="button-start-journey"
            >
              Start Your Journey
              <ChevronRight className="ml-2 w-5 h-5" />
            </Button>
          </Link>

          <p className="text-center text-muted-foreground text-sm">
            Already have an account?{" "}
            <Link href="/login" className="text-primary font-medium hover:underline" data-testid="link-login">
              Login
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
