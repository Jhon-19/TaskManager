import { createContext, useContext, useState } from "react";

interface TaskExtendContextValue {
  selectedDate: string;
  setSelectedDate: React.Dispatch<React.SetStateAction<string>>;
}

const TaskExtendContext = createContext<TaskExtendContextValue | null>(null);

export const TaskExtendProvider = (props: { children: React.ReactNode }) => {
  const { children } = props;

  const [selectedDate, setSelectedDate] = useState<string>("");

  const value = {
    selectedDate,
    setSelectedDate,
  };

  return (
    <TaskExtendContext.Provider value={value}>
      {children}
    </TaskExtendContext.Provider>
  );
};

export const useTaskExtendContext = () => {
  const context = useContext(TaskExtendContext);
  if (!context) {
    throw new Error(
      "useTaskExtendContext must be used within a TaskExtendProvider"
    );
  }
  return context;
};
