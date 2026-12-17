import { useNavigate } from 'react-router-dom';
import ApplicationForm from '../components/ApplicationForm';
import { applicationsApi } from '../api/applications';

export default function NewApplicationPage() {
  const navigate = useNavigate();

  const handleSubmit = async (values) => {
    await applicationsApi.create(values);
    navigate('/');
  };

  return (
    <>
      <div className="page-header">
        <h1>Add application</h1>
      </div>
      <ApplicationForm onSubmit={handleSubmit} submitLabel="Save application" />
    </>
  );
}
