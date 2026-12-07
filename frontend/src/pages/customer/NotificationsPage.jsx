import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, CheckCheck, RefreshCw } from 'lucide-react';
import DashboardLayout from '../../components/layout/DashboardLayout';
import PageHeader from '../../components/layout/PageHeader';
import {
  Button,
  EmptyState,
  ErrorMessage,
  LoadingSpinner,
  Pagination,
  StatusBadge,
} from '../../components/common';
import notificationService from '../../services/notification.service';
import { ROLES } from '../../utils/constants';
import { formatEnumLabel, formatShopDateTime } from '../../utils/formatters';
import { extractApiErrorMessage } from '../../utils/validators';

export default function NotificationsPage() {
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [notifications, setNotifications] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage('');
    try {
      const response = await notificationService.listMyNotifications({
        unreadOnly: unreadOnly ? 'true' : undefined,
        page,
        limit: 10,
      });
      const data = response?.data || {};
      setNotifications(data.notifications || []);
      setPagination(data.pagination || { page, limit: 10, total: 0, totalPages: 1 });
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to load notifications.'));
      setNotifications([]);
    } finally {
      setIsLoading(false);
    }
  }, [unreadOnly, page]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleMarkAsRead = async (id) => {
    try {
      await notificationService.markAsRead(id);
      setNotifications((prev) =>
        unreadOnly
          ? prev.filter((item) => item.id !== id)
          : prev.map((item) => (item.id === id ? { ...item, isRead: true } : item))
      );
    } catch {
      // Non-blocking error
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationService.markAllAsRead();
      loadNotifications();
    } catch (error) {
      setErrorMessage(extractApiErrorMessage(error, 'Unable to mark notifications as read.'));
    }
  };

  return (
    <DashboardLayout role={ROLES.CUSTOMER}>
      <PageHeader
        eyebrow="Customer Alerts"
        title="Notifications & Reminders"
        subtitle="Booking confirmations, payment receipts, pickup reminders, return deadlines, refund updates, and complaint replies."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={handleMarkAllRead}>
              <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Mark All Read
            </Button>
            <Button variant="outline" size="sm" onClick={loadNotifications}>
              <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
              Refresh
            </Button>
          </div>
        }
      />

      <div className="mb-6 flex flex-wrap gap-2">
        <Button
          variant={!unreadOnly ? 'primary' : 'outline'}
          size="sm"
          onClick={() => {
            setUnreadOnly(false);
            setPage(1);
          }}
        >
          All Notifications
        </Button>
        <Button
          variant={unreadOnly ? 'primary' : 'outline'}
          size="sm"
          onClick={() => {
            setUnreadOnly(true);
            setPage(1);
          }}
        >
          Unread Only
        </Button>
      </div>

      {errorMessage ? <ErrorMessage title="Notification Error" message={errorMessage} className="mb-6" /> : null}

      {isLoading ? (
        <LoadingSpinner fullPage label="Loading notifications..." />
      ) : notifications.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={unreadOnly ? 'All caught up!' : 'No notifications yet'}
          description="Notifications from booking confirmations, payments, pickups, refunds, and complaints appear here."
        />
      ) : (
        <div className="space-y-3">
          {notifications.map((item) => (
            <article
              key={item.id}
              className={`editorial-card flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center ${
                item.isRead ? 'bg-surface' : 'border-primary/35 bg-primary-soft/25'
              }`}
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge
                    label={item.isRead ? 'Read' : 'Unread'}
                    tone={item.isRead ? 'neutral' : 'primary'}
                  />
                  {item.notificationType ? (
                    <span className="text-[11px] uppercase tracking-wider text-text-muted">
                      {formatEnumLabel(item.notificationType)}
                    </span>
                  ) : null}
                  <span className="text-xs text-text-muted">
                    {formatShopDateTime(item.createdAt)}
                  </span>
                </div>

                <h2 className="text-sm font-medium text-text-dark">{item.title}</h2>
                <p className="text-xs leading-relaxed text-text-muted">{item.message}</p>
              </div>

              <div className="flex shrink-0 flex-wrap items-center gap-2">
                {item.relatedBookingId ? (
                  <Link to={`/customer/bookings/${item.relatedBookingId}`}>
                    <Button variant="outline" size="sm">
                      View Booking
                    </Button>
                  </Link>
                ) : null}
                {!item.isRead ? (
                  <Button variant="ghost" size="sm" onClick={() => handleMarkAsRead(item.id)}>
                    Mark as Read
                  </Button>
                ) : null}
              </div>
            </article>
          ))}

          <Pagination
            currentPage={pagination.page || page}
            totalPages={pagination.totalPages || 1}
            onPageChange={setPage}
          />
        </div>
      )}
    </DashboardLayout>
  );
}
