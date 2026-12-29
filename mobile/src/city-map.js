/* The aerial map with the companies, the way and the visitor. */
import { Camera, GeoJSONSource, Images, Layer, Map, Marker } from '@maplibre/maplibre-react-native';
import { Component, memo, useEffect, useMemo, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { fc, ft } from '../../desk/geo.js';
import { circleAround } from '../../desk/trip-line.js';
import { applied, useAccount } from './account';
import { mapStyle } from './map-style';
import { still, to } from './motion';
import { pick, useScreen } from './screen';
import { fromPoint, setHeld, trip, ui, useTrip } from './trip';
import { C } from './ui';

// without 'literal' the native side reads the name of the letters as a formula, and draws no names
const BOLD = ['literal', ['Noto Sans Bold']];
const START = { center: [46.6405, 24.7605], zoom: 11.5 },
  ABOVE = { ...START, zoom: 9.9 }; // where the opening leaves the visitor
const wide = k => ['interpolate', ['linear'], ['zoom'], 10, 4 * k, 17, 12 * k],
  round = { 'line-cap': 'round', 'line-join': 'round' },
  halo = { 'text-color': '#fff', 'text-halo-color': 'rgba(8,12,10,0.9)', 'text-halo-width': 1.8 };
const point = (at, props) => ft({ type: 'Point', coordinates: at }, props),
  line = (points, props) => ft({ type: 'LineString', coordinates: points }, props);

const Companies = memo(function Companies({ all, picking, applications }) {
  const points = useMemo(
    () => fc(all.map(c => point(c.at, { slug: c.slug, name: c.name, color: c.look[0], done: !!applied(c.slug) }))),
    [all, applications],
  );
  return (
    <GeoJSONSource
      id="companies"
      data={points}
      hitbox={{ top: 14, right: 14, bottom: 14, left: 14 }}
      onPress={picking ? undefined : e => pick(e.nativeEvent.features[0]?.properties.slug)}
    >
      <Layer
        id="company-dots"
        type="circle"
        paint={{
          'circle-color': ['get', 'color'],
          'circle-stroke-color': ['case', ['get', 'done'], C.act, '#fff'],
          'circle-stroke-width': ['interpolate', ['linear'], ['zoom'], 10, 1, 15, 2.5],
          'circle-radius': ['interpolate', ['linear'], ['zoom'], 10, 3.5, 15, 7],
        }}
      />
      <Layer
        id="company-names"
        type="symbol"
        minzoom={12.5}
        layout={{
          'text-field': ['get', 'name'],
          'text-font': BOLD,
          'text-size': 12,
          'text-max-width': 12,
          'text-anchor': 'bottom',
          'text-offset': [0, -0.8],
        }}
        paint={halo}
      />
    </GeoJSONSource>
  );
});

// The library closes the app when a source or a layer gets another id, so each of these has a key of its own:
// without it, React would turn the metro line into the car's when the visitor changes between them.
function Way({ state }) {
  if (state.by === 'car') {
    if (!state.car) return null;
    return (
      <GeoJSONSource key="way" id="way" data={fc([line(state.car.line.points)])}>
        <Layer
          id="way-edge"
          beforeId="chosen-dot"
          type="line"
          layout={round}
          paint={{ 'line-width': wide(1.7), 'line-color': C.on }}
        />
        <Layer
          id="way-line"
          beforeId="chosen-dot"
          type="line"
          layout={round}
          paint={{ 'line-width': wide(1), 'line-color': C.act }}
        />
      </GeoJSONSource>
    );
  }
  const legs = trip.legs();
  if (!legs) return null;
  const rides = legs.filter(l => l.ride);
  return (
    <>
      <GeoJSONSource
        key="legs"
        id="legs"
        data={fc(legs.map(l => line(l.path, { ride: !!l.ride, color: l.ride?.c ?? '#fff' })))}
      >
        <Layer
          id="ride-edge"
          beforeId="chosen-dot"
          type="line"
          filter={['get', 'ride']}
          layout={round}
          paint={{ 'line-width': wide(1.8), 'line-color': '#fff' }}
        />
        <Layer
          id="ride-line"
          beforeId="chosen-dot"
          type="line"
          filter={['get', 'ride']}
          layout={round}
          paint={{ 'line-width': wide(1.05), 'line-color': ['get', 'color'] }}
        />
        <Layer
          id="walk-line"
          beforeId="chosen-dot"
          type="line"
          filter={['!', ['get', 'ride']]}
          layout={round}
          paint={{ 'line-width': 5, 'line-color': '#fff', 'line-dasharray': [0.1, 1.8] }}
        />
      </GeoJSONSource>
      <GeoJSONSource
        key="stops"
        id="stops"
        data={fc(
          rides.flatMap(l =>
            l.stopsAt.map((p, x) => point(p, { color: l.ride.c, name: x === 0 ? l.from : x === l.count ? l.to : '' })),
          ),
        )}
      >
        <Layer
          id="stop-dots"
          beforeId="chosen-dot"
          type="circle"
          paint={{
            'circle-color': '#fff',
            'circle-stroke-color': ['get', 'color'],
            'circle-radius': ['case', ['==', ['get', 'name'], ''], 2.5, 6],
            'circle-stroke-width': ['case', ['==', ['get', 'name'], ''], 1.5, 4],
          }}
        />
        <Layer
          id="stop-names"
          beforeId="chosen-dot"
          type="symbol"
          filter={['!=', ['get', 'name'], '']}
          layout={{
            'text-field': ['get', 'name'],
            'text-font': BOLD,
            'text-size': 13,
            'text-anchor': 'top',
            'text-offset': [0, 0.9],
          }}
          paint={halo}
        />
      </GeoJSONSource>
    </>
  );
}

const Me = ({ me }) => (
  <>
    {me.accuracy > 5 && (
      <GeoJSONSource id="area" data={fc([ft({ type: 'Polygon', coordinates: [circleAround(me.at, me.accuracy)] })])}>
        <Layer id="area-fill" type="fill" paint={{ 'fill-color': '#2f7bff', 'fill-opacity': 0.18 }} />
      </GeoJSONSource>
    )}
    <GeoJSONSource id="me" data={fc([point(me.at, me.way === undefined ? {} : { way: me.way })])}>
      <Layer
        id="me-dot"
        type="circle"
        filter={['!', ['has', 'way']]}
        paint={{
          'circle-color': '#2f7bff',
          'circle-radius': 9,
          'circle-stroke-color': '#fff',
          'circle-stroke-width': 4,
        }}
      />
      <Layer
        id="me-arrow"
        type="symbol"
        filter={['has', 'way']}
        layout={{
          'icon-image': 'going',
          'icon-size': 0.34,
          'icon-rotate': ['get', 'way'],
          'icon-rotation-alignment': 'map',
          'icon-pitch-alignment': 'map',
          'icon-allow-overlap': true,
          'icon-ignore-placement': true,
        }}
      />
    </GeoJSONSource>
  </>
);

/** A slow ring round the chosen company, so that the eye finds it among the others. */
function Beat() {
  const t = useRef(null);
  t.current ??= new Animated.Value(0);
  useEffect(() => {
    if (still.on) return;
    const run = Animated.loop(to(t.current, 1, 1900));
    run.start();
    return () => run.stop();
  }, []);
  if (still.on) return null;
  return (
    <View style={styles.beat} pointerEvents="none">
      <Animated.View
        style={[
          styles.ring,
          {
            opacity: t.current.interpolate({ inputRange: [0, 1], outputRange: [0.9, 0] }),
            transform: [{ scale: t.current.interpolate({ inputRange: [0, 1], outputRange: [0.25, 1] }) }],
          },
        ]}
      />
    </View>
  );
}

/** A frame around places, with room for the buttons over the map. */
const around = points => {
  const x = points.map(p => p[0]),
    y = points.map(p => p[1]);
  return [Math.min(...x), Math.min(...y), Math.max(...x), Math.max(...y)];
};

/** A map that breaks leaves its place empty. The list and the directions go on without it. */
export class Safe extends Component {
  state = { broken: false };
  static getDerivedStateFromError = () => ({ broken: true });
  componentDidCatch(e) {
    console.error(`[map] ${e.message}`);
  }
  render() {
    return this.state.broken ? null : this.props.children;
  }
}

/** `top` and `bottom` are what covers the map: the search above it and the panel below. */
export function CityMap({ picking, onPicked, onReady, opened, top, bottom }) {
  const { lang, all, state } = useTrip(),
    camera = useRef(null),
    style = useMemo(() => mapStyle(lang), [lang]),
    { shown } = useScreen(),
    { applications } = useAccount(),
    room = { top, bottom, left: 0, right: 0 },
    { company, me, moving, by, on, car, there, options } = state,
    way = moving && me ? Math.round(me.facing ?? trip.bearing()) : undefined;

  const ease = more => camera.current?.easeTo({ padding: room, ...more });
  // the opening goes down into the map, and the map goes on with the same movement
  useEffect(() => {
    if (opened && !company && !me) ease({ ...START, duration: still.on ? 0 : 1700 });
  }, [opened]);
  useEffect(() => {
    if (company && !me && !picking) ease({ center: company.at, zoom: 16, pitch: 45, bearing: 0, duration: 1100 });
  }, [company, me, picking]);
  // the panel moved: what was in the middle of the free part stays there
  const rested = useRef(bottom);
  useEffect(() => {
    if (rested.current === bottom) return;
    rested.current = bottom;
    if (company && !moving && !me) ease({ center: company.at, duration: 350 });
  }, [bottom]);

  // the whole way, when it is chosen or found
  const legs = trip.legs(),
    ready = by === 'car' ? car : legs;
  useEffect(() => {
    if (!company || !me || moving || there || !ready) return;
    const points = by === 'car' ? car.line.points : legs.flatMap(l => l.path);
    camera.current?.fitBounds(around(points), {
      padding: { top: top + 50, bottom: bottom + 30, left: 50, right: 50 },
      pitch: 0,
      bearing: 0,
      duration: 1100,
    });
    // the walks are drawn street by street later, and the frame stays as it is
  }, [company?.slug, by, on, !!ready, moving, options]);

  useEffect(() => {
    if (!moving || !ui.held || !me) return;
    const ride = by === 'transit' && trip.legs()?.[state.leg]?.ride;
    ease({
      center: me.at,
      zoom: ride ? 15 : by === 'car' ? 16.5 : 17.5,
      pitch: ride ? 30 : 55,
      bearing: ride ? 0 : trip.bearing(),
      duration: 900,
    });
  }, [me, moving, ui.held, state.leg, by]);

  useEffect(() => {
    if (there) ease({ center: company.at, zoom: 17.5, pitch: 30, duration: 900 });
  }, [there]);
  useEffect(() => {
    if (!company && me) ease({ center: me.at, zoom: 14, pitch: 0, bearing: 0, duration: 900 });
  }, [company, me]);

  return (
    <View style={StyleSheet.absoluteFill}>
      <Map
        style={StyleSheet.absoluteFill}
        mapStyle={style}
        compass={false}
        logo={false}
        attributionPosition={{ bottom: Math.round(bottom) + 8, left: 8 }}
        onDidFinishLoadingMap={onReady}
        onPress={e => {
          if (!picking) return;
          fromPoint(e.nativeEvent.lngLat);
          onPicked();
        }}
        onRegionWillChange={e => e.nativeEvent.userInteraction && setHeld(false)}
      >
        <Camera ref={camera} initialViewState={ABOVE} />
        <Images images={{ going: require('../assets/going.png') }} />
        <Companies all={shown ?? all} picking={picking || moving} applications={applications} />
        <Way state={state} />
        {me && <Me me={{ ...me, way }} />}
        {company && !moving && (
          <Marker key={company.slug} lngLat={company.at}>
            <Beat />
          </Marker>
        )}
        {company && (
          <GeoJSONSource id="chosen" data={fc([point(company.at, { name: company.name })])}>
            <Layer
              id="chosen-dot"
              type="circle"
              paint={{
                'circle-color': C.act,
                'circle-radius': 8,
                'circle-stroke-color': C.on,
                'circle-stroke-width': 4,
              }}
            />
            <Layer
              id="chosen-name"
              type="symbol"
              layout={{
                'text-field': ['get', 'name'],
                'text-font': BOLD,
                'text-size': 16,
                'text-anchor': 'bottom',
                'text-offset': [0, -0.9],
                'text-allow-overlap': true,
              }}
              paint={{ ...halo, 'text-color': C.act, 'text-halo-color': C.on, 'text-halo-width': 2.5 }}
            />
          </GeoJSONSource>
        )}
      </Map>
    </View>
  );
}

const styles = StyleSheet.create({
  beat: { width: 120, height: 120 },
  ring: { width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: C.act },
});
