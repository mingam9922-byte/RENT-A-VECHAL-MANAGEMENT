import Select from '../common/Select';

export const VEHICLE_SORT_OPTIONS = [
  { value: 'recent', label: 'Recently Added' },
  { value: 'price_asc', label: 'Price: Low to High' },
  { value: 'price_desc', label: 'Price: High to Low' },
  { value: 'brand_asc', label: 'Brand: A to Z' },
];

export default function VehicleSort({ value = 'recent', onChange, className = '' }) {
  return (
    <div className={`w-full sm:w-52 ${className}`}>
      <Select
        aria-label="Sort vehicles"
        placeholder=""
        value={value}
        onChange={(event) => onChange?.(event.target.value)}
        options={VEHICLE_SORT_OPTIONS}
      />
    </div>
  );
}
