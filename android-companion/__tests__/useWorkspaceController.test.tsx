import React from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import renderer, { act } from 'react-test-renderer';
import * as Keychain from 'react-native-keychain';
import {
  createCodespaceForRepository,
  createPublicRepository,
  fetchCodespaces,
  fetchPublicGitHubOverview,
} from '../src/GitHubApi';
import { useWorkspaceController } from '../src/useWorkspaceController';

jest.mock('react-native-keychain', () => ({
  getGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
  setGenericPassword: jest.fn(),
}));

jest.mock('../src/GitHubApi', () => ({
  createCodespaceForRepository: jest.fn(),
  createPublicRepository: jest.fn(),
  fetchCodespaces: jest.fn(),
  fetchPublicGitHubOverview: jest.fn(),
  getCodespaceUrl: jest.fn(),
}));

let currentController: ReturnType<typeof useWorkspaceController>;

function ControllerHarness() {
  currentController = useWorkspaceController();
  return null;
}

describe('useWorkspaceController foreground refresh', () => {
  let stateListener: ((state: AppStateStatus) => void) | undefined;

  beforeEach(() => {
    jest.clearAllMocks();
    stateListener = undefined;
    jest.mocked(Keychain.getGenericPassword).mockResolvedValue({
      username: 'github',
      password: 'stored-token',
      service: 'test',
      storage: 'keychain',
    });
    jest.mocked(fetchCodespaces).mockResolvedValue([]);
    jest.mocked(fetchPublicGitHubOverview).mockResolvedValue({
      login: 'octo',
      repositories: [],
      pullRequests: [],
    });
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation((_event, listener) => {
        stateListener = listener;
        return { remove: jest.fn() };
      });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('keeps the saved connection and refreshes when returning from the background', async () => {
    let screen!: renderer.ReactTestRenderer;
    await act(async () => {
      screen = renderer.create(<ControllerHarness />);
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });
    expect(currentController.token).toBe('stored-token');
    expect(fetchCodespaces).toHaveBeenCalledTimes(1);

    await act(async () => {
      stateListener?.('background');
      stateListener?.('active');
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });

    expect(currentController.token).toBe('stored-token');
    expect(fetchCodespaces).toHaveBeenCalledTimes(2);
    expect(fetchPublicGitHubOverview).toHaveBeenCalledTimes(2);
    await act(async () => screen.unmount());
  });

  it('keeps the saved token after a temporary network failure and retries on return', async () => {
    jest
      .mocked(fetchCodespaces)
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce([]);
    let screen!: renderer.ReactTestRenderer;
    await act(async () => {
      screen = renderer.create(<ControllerHarness />);
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });

    expect(currentController.token).toBe('stored-token');
    expect(currentController.status).toBe('Network unavailable');
    expect(fetchCodespaces).toHaveBeenCalledTimes(1);

    await act(async () => {
      stateListener?.('background');
      stateListener?.('active');
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });

    expect(currentController.token).toBe('stored-token');
    expect(fetchCodespaces).toHaveBeenCalledTimes(2);
    await act(async () => screen.unmount());
  });

  it('adds explicitly created public repositories and Codespaces to the workspace state', async () => {
    const repository = {
      id: 8,
      fullName: 'octo/new-public-repo',
      description: '',
      language: '',
      htmlUrl: 'https://github.com/octo/new-public-repo',
      updatedAt: '2025-02-01T00:00:00Z',
      defaultBranch: 'main',
    };
    const codespace = {
      name: 'new-space',
      displayName: 'new-public-repo',
      repository: repository.fullName,
      state: 'Queued',
      webUrl: 'https://github.com/codespaces/new-space',
    };
    jest.mocked(createPublicRepository).mockResolvedValue(repository);
    jest.mocked(createCodespaceForRepository).mockResolvedValue(codespace);

    let screen!: renderer.ReactTestRenderer;
    await act(async () => {
      screen = renderer.create(<ControllerHarness />);
      await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
    });

    await act(async () => {
      await currentController.createRepository('new-public-repo', '');
    });
    expect(currentController.repositories).toContainEqual(repository);

    await act(async () => {
      await currentController.createCodespace(repository);
    });
    expect(currentController.codespaces).toContainEqual(codespace);
    await act(async () => screen.unmount());
  });
});
