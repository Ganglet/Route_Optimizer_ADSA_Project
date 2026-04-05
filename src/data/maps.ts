import { MapScenario } from '../types';

export const MAP_SCENARIOS: MapScenario[] = [
  {
    id: 'delhi',
    name: 'New Delhi',
    center: { lat: 28.6220, lng: 77.2230 },
    zoom: 14,
    start: { position: { lat: 28.6315, lng: 77.2167 }, label: 'Connaught Place' },
    end:   { position: { lat: 28.6129, lng: 77.2295 }, label: 'India Gate' },
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    center: { lat: 18.9310, lng: 72.8351 },
    zoom: 14,
    start: { position: { lat: 18.9548, lng: 72.8209 }, label: 'Bandra Station' },
    end:   { position: { lat: 18.9220, lng: 72.8347 }, label: 'Gateway of India' },
  },
  {
    id: 'london',
    name: 'London',
    center: { lat: 51.5065, lng: -0.1010 },
    zoom: 14,
    start: { position: { lat: 51.5080, lng: -0.1281 }, label: 'Trafalgar Square' },
    end:   { position: { lat: 51.5055, lng: -0.0754 }, label: 'Tower Bridge' },
  },
  {
    id: 'newyork',
    name: 'New York',
    center: { lat: 40.7450, lng: -73.9900 },
    zoom: 14,
    start: { position: { lat: 40.7580, lng: -73.9855 }, label: 'Times Square' },
    end:   { position: { lat: 40.7359, lng: -73.9906 }, label: 'Union Square' },
  },
  {
    id: 'paris',
    name: 'Paris',
    center: { lat: 48.8595, lng: 2.3161 },
    zoom: 14,
    start: { position: { lat: 48.8584, lng: 2.2945 }, label: 'Eiffel Tower' },
    end:   { position: { lat: 48.8606, lng: 2.3376 }, label: 'The Louvre' },
  },
];
