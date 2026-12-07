import { useEffect, useState } from 'react';
import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import shopService from '../../services/shop.service';
import Button from './Button';
import ErrorMessage from './ErrorMessage';

export default function ShopLocation({ compact = false, className = '' }) {
  const [location, setLocation] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function fetchShopLocation() {
      setIsLoading(true);
      setErrorMessage('');
      try {
        const response = await shopService.getShopLocation();
        if (isMounted) {
          setLocation(response?.data?.location ?? null);
        }
      } catch (error) {
        if (isMounted) {
          setErrorMessage(
            error?.message || 'Unable to load the rental shop location from the backend.'
          );
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchShopLocation();
    return () => {
      isMounted = false;
    };
  }, []);

  const hasCoordinates =
    location &&
    typeof location.latitude === 'number' &&
    typeof location.longitude === 'number';

  const openInMapsUrl = hasCoordinates
    ? `https://www.google.com/maps/search/?api=1&query=${location.latitude},${location.longitude}`
    : '#';

  const directionsUrl =
    location?.directionsUrl ||
    (hasCoordinates
      ? `https://www.google.com/maps/dir/?api=1&destination=${location.latitude},${location.longitude}`
      : '#');

  const embedMapUrl = hasCoordinates
    ? `https://maps.google.com/maps?q=${location.latitude},${location.longitude}&z=15&output=embed`
    : '';

  if (compact) {
    return (
      <section className={`editorial-card space-y-4 p-5 ${className}`}>
        <div className="flex items-start gap-2.5 border-b border-border pb-3">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <div>
            <h3 className="text-sm font-medium text-text-dark">Pickup &amp; Return Shop Location</h3>
            <p className="text-xs text-text-muted">Single-hub pickup &amp; drop-off counter</p>
          </div>
        </div>

        {isLoading ? (
          <div className="animate-pulse space-y-2" aria-hidden="true">
            <div className="h-4 w-40 rounded bg-warm-grey/60" />
            <div className="h-3 w-full rounded bg-warm-grey/50" />
            <div className="h-32 w-full rounded-sm bg-warm-grey/40" />
          </div>
        ) : errorMessage ? (
          <ErrorMessage title="Location Unavailable" message={errorMessage} />
        ) : location ? (
          <div className="space-y-3">
            <div>
              <p className="text-sm font-medium text-text-dark">{location.shopName}</p>
              <p className="mt-0.5 text-xs leading-relaxed text-text-muted">{location.address}</p>
            </div>

            {embedMapUrl ? (
              <div className="overflow-hidden rounded-sm border border-border bg-warm-grey/30">
                <iframe
                  title={`Map preview for ${location.shopName}`}
                  src={embedMapUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-44 w-full border-0"
                />
              </div>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="primary" size="sm">
                  <Navigation className="h-3.5 w-3.5" aria-hidden="true" />
                  Get Directions
                </Button>
              </a>
              <a href={openInMapsUrl} target="_blank" rel="noopener noreferrer">
                <Button variant="outline" size="sm">
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  Open in Google Maps
                </Button>
              </a>
            </div>
          </div>
        ) : null}
      </section>
    );
  }

  return (
    <section id="shop-location" className={`border-b border-border bg-background py-12 sm:py-16 ${className}`}>
      <div className="editorial-container">
        <div className="grid items-center gap-8 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-5">
            <div>
              <p className="text-xs font-medium uppercase tracking-wider text-primary">
                Single Rental Hub
              </p>
              <h2 className="mt-1 font-serif text-2xl text-text-dark sm:text-3xl">
                Visit Our Rental Shop
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-text-muted">
                All bike and scooter pickups and returns take place at our single verified shop
                location.
              </p>
            </div>

            {isLoading ? (
              <div className="editorial-card animate-pulse space-y-3 p-5" aria-hidden="true">
                <div className="h-5 w-48 rounded bg-warm-grey/60" />
                <div className="h-4 w-full rounded bg-warm-grey/50" />
                <div className="h-4 w-3/4 rounded bg-warm-grey/50" />
              </div>
            ) : errorMessage ? (
              <ErrorMessage title="Unable to Load Shop Address" message={errorMessage} />
            ) : location ? (
              <div className="editorial-card space-y-4 p-5">
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm border border-border bg-primary-soft text-primary">
                    <MapPin className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h3 className="text-base font-medium text-text-dark">{location.shopName}</h3>
                    <p className="mt-1 text-sm leading-relaxed text-text-muted">
                      {location.address}
                    </p>
                    {hasCoordinates ? (
                      <p className="mt-1.5 text-xs text-text-muted">
                        Coordinates: {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-wrap gap-3 border-t border-border pt-4">
                  <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="primary" size="sm">
                      <Navigation className="h-4 w-4" aria-hidden="true" />
                      Get Directions
                    </Button>
                  </a>
                  <a href={openInMapsUrl} target="_blank" rel="noopener noreferrer">
                    <Button variant="outline" size="sm">
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                      Open in Google Maps
                    </Button>
                  </a>
                </div>
              </div>
            ) : null}
          </div>

          <div className="lg:col-span-7">
            <div className="editorial-card overflow-hidden p-2">
              {isLoading ? (
                <div className="h-72 w-full animate-pulse rounded-sm bg-warm-grey/45 sm:h-80" />
              ) : embedMapUrl ? (
                <iframe
                  title={`Google Maps preview for ${location?.shopName || 'Rental Shop'}`}
                  src={embedMapUrl}
                  loading="lazy"
                  referrerPolicy="no-referrer-when-downgrade"
                  className="h-72 w-full rounded-sm border-0 sm:h-80"
                />
              ) : (
                <div className="flex h-72 w-full flex-col items-center justify-center gap-2 rounded-sm bg-warm-grey/30 p-6 text-center sm:h-80">
                  <MapPin className="h-7 w-7 text-text-muted" aria-hidden="true" />
                  <p className="text-sm font-medium text-text-dark">Map preview unavailable</p>
                  <p className="text-xs text-text-muted">
                    Connect the backend server to load the configured shop location coordinates.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
