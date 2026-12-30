import { useTheme } from "expo-router";
import { type ReactElement, useMemo, useState } from "react";
import {
  Platform,
  Pressable,
  SectionList,
  StyleSheet,
  Text,
} from "react-native";
import type { News } from "@/angel/news";
import { NewsRow } from "@/angel/news-row";
import { ShiftRow } from "@/angel/shift-row";
import type { Shift } from "@/angel/shifts";
import { useAngel } from "@/angel/use-angel";
import { RoomRow } from "@/calendar/room-row";
import { useNow } from "@/clock";
import { BesideTabBar } from "@/components/beside-tab-bar";
import { FilterPills } from "@/components/filter-pills";
import { ScheduleLoading } from "@/components/schedule-loading";
import { SearchBar } from "@/components/search-bar";
import { SectionTitle } from "@/components/section-title";
import type { Place } from "@/map/map";
import { PlaceRow } from "@/map/place-row";
import { createPlaceSearch } from "@/map/places";
import { usePlaces } from "@/map/use-map";
import { PersonRow } from "@/people/person-row";
import type { Schedule } from "@/schedule/schedule";
import { createSearch, searchNames } from "@/schedule/search";
import { useSchedule } from "@/schedule/use-schedule";
import { SessionRow } from "@/sessions/session-row";

// Short queries match so many names that the sessions would be out of sight.
const SHORT_LIST = 3;

export default function SearchScreen() {
  const { schedule } = useSchedule();
  const { connected, shifts, news } = useAngel();
  const [query, setQuery] = useState("");
  // The tab exists since the start, which is too early to ask c3nav.
  const places = usePlaces(query.trim() !== "");

  return (
    <>
      <SearchBar
        placeholder={[
          "Sessions",
          ...(connected ? ["shifts"] : []),
          "people",
          // Other platforms have no map yet.
          Platform.OS === "ios" ? "places" : "rooms",
        ].join(", ")}
        onChangeText={setQuery}
      />
      {schedule ? (
        <BesideTabBar>
          <Results
            schedule={schedule}
            shifts={shifts ?? []}
            news={news}
            places={places}
            query={query}
          />
        </BesideTabBar>
      ) : (
        <ScheduleLoading />
      )}
    </>
  );
}

type Row = { key: string; element: ReactElement };

function Results({
  schedule,
  shifts,
  news,
  places,
  query,
}: {
  schedule: Schedule;
  shifts: Shift[];
  news: News[] | null;
  places: Place[] | null;
  query: string;
}) {
  const { colors } = useTheme();
  const now = useNow();
  // Building the index is slow, and the React Compiler does not cache it.
  const search = useMemo(() => createSearch(schedule), [schedule]);
  const { rooms, people, sessions } = useMemo(
    () => search(query),
    [search, query],
  );
  // Without a query, all names match.
  const foundShifts = query.trim()
    ? searchNames(shifts, ({ title, type, place }) =>
        [title, type, place].join("\n"),
      )(query)
    : [];
  const searchNews = useMemo(
    () => searchNames(news ?? [], ({ title, text }) => `${title}\n${text}`),
    [news],
  );
  const foundNews = query.trim() ? searchNews(query) : [];
  const searchPlaces = useMemo(() => createPlaceSearch(places ?? []), [places]);
  const foundPlaces = query.trim() ? searchPlaces(query) : [];
  // The title of the only section to show. A new search starts with all.
  const [kind, setKind] = useState<string | null>(null);
  if (kind && !query.trim()) setKind(null);

  const shorten = (title: string, rows: Row[]): Row[] =>
    rows.length <= SHORT_LIST + 1 || title === kind
      ? rows
      : [
          ...rows.slice(0, SHORT_LIST),
          {
            key: `all-${title}`,
            element: (
              <ShowAll count={rows.length} onPress={() => setKind(title)} />
            ),
          },
        ];

  const sections = [
    {
      title: "Rooms",
      data: shorten(
        "Rooms",
        rooms.map(({ id, name }) => ({
          key: id,
          element: <RoomRow id={id} name={name} />,
        })),
      ),
    },
    {
      title: "Places",
      data: shorten(
        "Places",
        foundPlaces.map((place) => ({
          key: String(place.id),
          element: <PlaceRow place={place} />,
        })),
      ),
    },
    {
      title: "People",
      data: shorten(
        "People",
        people.map((found) => ({
          key: found.person.id,
          element: <PersonRow found={found} tab="search" />,
        })),
      ),
    },
    {
      title: "My shifts",
      data: shorten(
        "My shifts",
        foundShifts.map((shift) => ({
          key: shift.id,
          element: (
            <ShiftRow
              shift={shift}
              schedule={schedule}
              now={now}
              tab="search"
            />
          ),
        })),
      ),
    },
    {
      title: "Angel news",
      data: shorten(
        "Angel news",
        foundNews.map((item) => ({
          key: item.id,
          element: <NewsRow news={item} schedule={schedule} tab="search" />,
        })),
      ),
    },
    {
      title: "Sessions",
      data: sessions.map((session) => ({
        key: session.id,
        element: (
          <SessionRow
            session={session}
            schedule={schedule}
            now={now}
            tab="search"
          />
        ),
      })),
    },
  ]
    // Otherwise a section that appears would rebuild the rows of all others.
    .map((section) => ({ ...section, key: section.title }))
    .filter(({ title, data }) => data.length > 0 || title === kind);

  return (
    <SectionList
      sections={
        kind
          ? sections.filter(({ title, data }) => title === kind && data[0])
          : sections
      }
      ListHeaderComponent={
        kind || sections.length > 1 ? (
          <FilterPills
            options={sections.map(({ title }) => title)}
            selected={kind}
            onSelect={setKind}
          />
        ) : undefined
      }
      renderItem={({ item }) => item.element}
      renderSectionHeader={({ section }) => (
        <SectionTitle title={section.title} />
      )}
      stickySectionHeadersEnabled={false}
      contentInsetAdjustmentBehavior="automatic"
      keyboardDismissMode="on-drag"
      keyboardShouldPersistTaps="handled"
      ListEmptyComponent={
        query.trim() ? (
          <Text style={[styles.message, { color: colors.text }]}>
            Nothing found.
          </Text>
        ) : undefined
      }
    />
  );
}

function ShowAll({ count, onPress }: { count: number; onPress: () => void }) {
  const { colors } = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.all, { opacity: pressed ? 0.5 : 1 }]}
    >
      <Text style={[styles.allText, { color: colors.primary }]}>
        Show all {count}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  message: { textAlign: "center", padding: 24, fontSize: 17, opacity: 0.6 },
  all: { justifyContent: "center", minHeight: 44, marginHorizontal: 16 },
  allText: { fontSize: 17 },
});
