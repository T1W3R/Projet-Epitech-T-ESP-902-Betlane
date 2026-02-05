export type TabParamList = {
  Race: undefined;
  Teams: undefined;
  Stats: undefined;
  Profile: undefined;
};

export type RootStackParamList = {
  MainTabs: undefined;
  TeamDetail: { teamId: string };
  Leaderboard: { teamId: string };
  CreateTeam: undefined;
  Login: undefined;
  Signup: undefined;
};
