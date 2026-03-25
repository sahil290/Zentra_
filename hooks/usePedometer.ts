import { Pedometer } from "expo-sensors";
import { useEffect, useState } from "react";

export const usePedometer = () => {
  const [steps, setSteps] = useState(0);
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    let subscription: any;

    const start = async () => {
      const isAvailable = await Pedometer.isAvailableAsync();
      setAvailable(isAvailable);

      if (!isAvailable) return;

      const end = new Date();
      const start = new Date();
      start.setHours(0, 0, 0, 0);

      try {
        const result = await Pedometer.getStepCountAsync(start, end);
        if (result) setSteps(result.steps);
      } catch (error) {
        console.log("Step counting history not supported on this platform");
      }

      subscription = Pedometer.watchStepCount((result) => {
        setSteps((prev) => prev + result.steps);
      });
    };

    start();
    return () => subscription?.remove();
  }, []);

  const goal = 8000;
  const progress = Math.min(steps / goal, 1);
  const percentage = Math.round(progress * 100);
  const remaining = Math.max(goal - steps, 0);
  const goalMet = steps >= goal;

  return { steps, available, goal, progress, percentage, remaining, goalMet };
};
