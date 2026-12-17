import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import ApplicationForm from '../components/ApplicationForm';
import Spinner from '../components/Spinner';
import Alert from '../components/Alert';
import { applicationsApi } from '../api/applications';
import { formatDate } from '../utils/format';

export default function EditApplicationPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [application, setApplication] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    applicationsApi
      .get(id, controller.signal)
      .then(setApplication)
      .catch((err) => {
        if (err.name !== 'AbortError') setError(err);
      });
    return () => controller.abort();
  }, [id]);

  if (error) {
    return (
      <div className="empty card">
        <Alert>{error.status === 404 || error.status === 400 ? 'This application does not exist.' : error.message}</Alert>
        <Link to="/" className="btn">
          Back to applications
        </Link>
      </div>
    );
  }
  if (!application) return <Spinner label="Loading application" />;

  const handleSubmit = async (values) => {
    await applicationsApi.update(id, values);
    navigate('/');
  };

  return (
    <>
      <div className="page-header">
        <div>
          <h1>
            {application.company} <span className="muted">· {application.role}</span>
          </h1>
          <p className="muted">
            Added {formatDate(application.createdAt)} · Last updated {formatDate(application.updatedAt)}
          </p>
        </div>
      </div>
      <ApplicationForm initial={application} onSubmit={handleSubmit} submitLabel="Save changes" />
    </>
  );
}
