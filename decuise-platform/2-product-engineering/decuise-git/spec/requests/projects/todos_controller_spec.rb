# frozen_string_literal: true

require('spec_helper')

RSpec.describe Projects::TodosController, feature_category: :notifications do
  let_it_be(:user)    { create(:user) }
  let_it_be(:project, freeze: false) { create(:project) }

  let(:issue)         { create(:issue, project: project) }
  let(:merge_request) { create(:merge_request, source_project: project) }
  let(:design)        { create(:design, :with_versions, project: project, issue: issue) }
  let(:parent)        { project }

  shared_examples 'issuable todo actions' do
    it_behaves_like 'todos actions'

    context 'when not authorized for resource' do
      before do
        project.update!(visibility_level: Gitlab::VisibilityLevel::PUBLIC)
        project.project_feature.update!(issues_access_level: ProjectFeature::PRIVATE)
        project.project_feature.update!(merge_requests_access_level: ProjectFeature::PRIVATE)
        sign_in(user)
      end

      it "doesn't create todo" do
        expect { post_create }.not_to change { user.todos.count }
        expect(response).to have_gitlab_http_status(:not_found)
      end
    end
  end

  context 'for issues' do
    describe 'POST /:namespace/:project/-/todos' do
      def post_create
        post project_todos_path(project, format: :html),
          params: {
            issuable_id: issue.id,
            issuable_type: 'issue'
          }
      end

      it_behaves_like 'issuable todo actions'
    end
  end

  context 'for merge requests' do
    describe 'POST /:namespace/:project/-/todos' do
      def post_create
        post project_todos_path(project, format: :html),
          params: {
            issuable_id: merge_request.id,
            issuable_type: 'merge_request'
          }
      end

      it_behaves_like 'issuable todo actions'
    end
  end

  context 'for designs' do
    include DesignManagementTestHelpers

    before do
      enable_design_management
    end

    describe 'POST /:namespace/:project/-/todos' do
      def post_create
        post project_todos_path(project, format: :html),
          params: {
            issue_id: issue.id,
            issuable_id: design.id,
            issuable_type: 'design'
          }
      end

      it_behaves_like 'todos actions'
    end
  end
end
