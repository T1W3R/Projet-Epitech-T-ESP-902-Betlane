import * as React from "react";
import { View, Text, FlatList, TouchableOpacity } from "react-native";
import { useGetLiveRaceDataQuery } from "../services/f1Api";
import Spinner from "./Spinner";

const LiveListExample = () => {
  const { data, isLoading, error, refetch, isFetching } =
    useGetLiveRaceDataQuery(undefined, { refetchOnMountOrArgChange: false });

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
        <Spinner size={48} />
      </View>
    );
  }

  if (error) {
    return (
      <View style={{ padding: 16 }}>
        <Text>Erreur</Text>
        <TouchableOpacity onPress={refetch} style={{ marginTop: 8 }}>
          <Text>Réessayer</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View
        style={{
          padding: 12,
          flexDirection: "row",
          alignItems: "center",
          justifyContent: "space-between",
        }}
      >
        <Text>{data?.race.name ?? "Course"}</Text>
        <TouchableOpacity onPress={refetch} disabled={isFetching}>
          <Text>{isFetching ? "Mise à jour..." : "Actualiser"}</Text>
        </TouchableOpacity>
      </View>
      <FlatList
        data={data?.leaderboard ?? []}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            style={{
              paddingHorizontal: 16,
              paddingVertical: 10,
              flexDirection: "row",
            }}
          >
            <Text style={{ width: 28 }}>{item.position}.</Text>
            <Text style={{ width: 56 }}>{item.name}</Text>
            <Text style={{ flex: 1 }}>{item.team}</Text>
          </View>
        )}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, backgroundColor: "#333" }} />
        )}
      />
    </View>
  );
};

export default LiveListExample;
